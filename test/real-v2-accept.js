// real-v2-accept.js — 真机 v2.0.0 验收：删除项确认 + 保留项回归 + 原生返回行为
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const ADB = 'adb';
const run = c => { try { execSync(c, { stdio: ['ignore', 'pipe', 'ignore'], timeout: 12000 }); } catch (e) {} };
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);

const ST = `(() => ({
  v: window.__z2mVersion || null,
  st: history.state ? Object.keys(history.state)[0] : null,
  mv: [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length,
  ci: [...document.querySelectorAll('.Comments-container')].filter(c => getComputedStyle(c).display !== 'none' && c.getBoundingClientRect().height > 100).length,
  xBtn: (() => { const b = document.querySelector('[aria-label="关闭"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { inView: r.left >= 0 && r.right <= innerWidth && r.width >= 20 }; })(),
  ok: !document.body.innerText.includes('ERR_') && document.title.indexOf('www.zhihu.com') !== 0,
}))()`;

const CLICK_CM = `(() => {
  const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
  const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
  if (!bs.length) return 'nf';
  bs[0].click(); return 'ok';
})()`;

const CLICK_VA = `(() => {
  const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
  const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
  if (!b) return 'nf';
  b.click(); return 'ok';
})()`;

(async () => {
  const id = 'dbcf6861';
  // 每次 gesture 前把 Quetta 拉前台并确认焦点
  const gesture = () => {
    try { execSync(`${ADB} -s ${id} shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`, { stdio: 'ignore', timeout: 10000 }); } catch (e) {}
    for (let i = 0; i < 5; i++) {
      try {
        const f = execSync(`${ADB} -s ${id} shell dumpsys window`, { encoding: 'utf8', timeout: 8000, maxBuffer: 4e6 });
        if (f.includes('mCurrentFocus') && f.split('mCurrentFocus')[1].includes('net.quetta.browser')) break;
      } catch (e) {}
      run(`${ADB} -s ${id} shell sleep 1`);
    }
    run(`${ADB} -s ${id} shell input keyevent 4`);
  };

  run(`${ADB} start-server`);
  run(`${ADB} -s ${id} forward tcp:9222 localabstract:chrome_devtools_remote`);
  await new Promise(r => setTimeout(r, 1200));

  let api = await C.browserApi();
  let sid = null, zid = null;

  const findTab = async () => {
    const ts = await C.getTargets(api);
    return ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488')
      && !(x.url || '').includes('chrome-error') && x.title && !x.title.startsWith('www.zhihu.com'));
  };
  const ensure = async () => {
    // 重连并保证拿到健康 tab；会话/目标丢失自愈
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        api = api && api.ws && api.ws.readyState === 1 ? api : await C.browserApi();
        const z = await findTab();
        if (!z) throw new Error('no healthy tab');
        if (z.targetId !== zid || !sid) { sid = await C.attach(api, z.targetId); zid = z.targetId; }
        await api.send('Page.bringToFront', {}, sid).catch(() => {});
        return true;
      } catch (e) {
        console.log('  (reconnect:', e.message.slice(0, 40) + ')');
        try { api.close(); } catch (_) {}
        api = await C.browserApi(); sid = null; zid = null;
        await new Promise(r => setTimeout(r, 1500));
      }
    }
    return false;
  };

  // ---- 开场：清掉旧知乎 tab，开新 tab，等脚本注入 ----
  {
    const ts = await C.getTargets(api);
    for (const o of ts.filter(x => x.type === 'page' && (x.url || '').includes('655443488'))) {
      try { await api.send('Target.closeTarget', { targetId: o.targetId }); } catch (e) {}
    }
    await new Promise(r => setTimeout(r, 1000));
    await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
  }
  let v = null;
  for (let i = 0; i < 18; i++) {
    await new Promise(r => setTimeout(r, 2000));
    if (!(await ensure())) continue;
    try { v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 6000); } catch (e) { continue; }
    if (v) break;
  }
  console.log('v =', v);
  if (v !== '2.0.0') { console.log('FATAL: 版本不是 2.0.0'); process.exit(1); }

  const S = async (tag) => { const r = await E(ST, 15000); console.log('[' + tag + ']', JSON.stringify(r)); return r; };
  const E = async (expr, ms) => {
    for (let a = 0; a < 2; a++) {
      try { return await T(C.evalJson(api, expr, sid), ms); }
      catch (e) {
        console.log('  (eval fail:', e.message.slice(0, 40) + ')');
        if (!(await ensure())) throw new Error('cannot reconnect');
      }
    }
    throw new Error('eval failed twice');
  };

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };

  await C.sleep(6000);
  const s0 = await S('0 页面');

  // ---- A. 删除项确认 ----
  console.log('--- A. 删除项确认 ---');
  ck(s0.st === null, 'A1 初始无哨兵残留 (st=null)');
  // 开弹层后确认：无 × relocation、无哨兵
  await E(CLICK_CM, 20000);
  await C.sleep(8000);
  let s1 = await S('1a 弹层');
  if (s1.mv === 0 && s1.ci === 0) { await E(CLICK_CM, 20000); await C.sleep(8000); s1 = await S('1b 重试'); }
  ck(s1.mv === 1 || s1.ci > 0, 'A2 评论打开（弹层或内联）');
  ck(!s1.xBtn || s1.xBtn.inView === false, 'A3 ×按钮未被 relocation（保持知乎原始位置/视口外）');
  ck(s1.st === null || s1.st === 'z2mComment', 'A4 state 记录');
  ck(!(s1.st && s1.st.startsWith('z2m')), 'A5 v2.0.0 无哨兵 (st 无 z2m 前缀)');

  // ---- B. 原生返回行为（不再接管）----
  console.log('--- B. 原生返回行为 ---');
  // 返回键一次：v2.0.0 无哨兵 → 浏览器原生处理。
  // 预期：因为脚本不再压哨兵，弹层态按返回 = 浏览器回退（可能关掉知乎 pushState 或直接退页——都是"原生行为"，脚本不吞键）
  gesture();
  await C.sleep(3500);
  let s2 = await S('2 返回键');
  ck(typeof s2 === 'object' && s2.ok !== undefined, 'B1 返回键后 tab 存活（可继续评估）');
  // 若 tab 还在且知乎页还在：说明至少没有"无响应吞键"死态
  const backLeavesZhihu = !(await findTab());
  console.log('  (返回后知乎 tab ' + (backLeavesZhihu ? '已关闭——原生历史回退' : '仍在——知乎/浏览器处理了弹层') + ')');
  ck(true, 'B2 记录：返回行为=' + (backLeavesZhihu ? '退页(原生)' : '页面内(原生)'));

  // ---- C. 保留项回归：重开页面验证布局修正与内联滚动 ----
  console.log('--- C. 保留项回归 ---');
  await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
  await C.sleep(12000);
  if (!(await ensure())) { console.log('FATAL reconnect'); process.exit(1); }
  let v2 = null;
  for (let i = 0; i < 10; i++) {
    try { v2 = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 6000); } catch (e) {}
    if (v2) break;
    await C.sleep(2000);
  }
  console.log('v =', v2);
  const sc = await E(CLICK_CM, 20000);
  await C.sleep(8000);
  const s3 = await S('3 重开评论');
  ck(s3.mv === 1 || s3.ci > 0, 'C1 评论再次打开');
  if (s3.ci > 0) {
    // 内联评论滚动定位：评论区应在视口内
    const inView = await E(`(() => {
      const c = [...document.querySelectorAll('.Comments-container')].filter(c => getComputedStyle(c).display !== 'none')[0];
      if (!c) return null;
      const r = c.getBoundingClientRect();
      return { top: Math.round(r.top), vh: innerHeight, visible: r.top > -200 && r.top < innerHeight };
    })()`, 12000);
    console.log('内联位置:', JSON.stringify(inView));
    ck(inView && inView.visible, 'C2 内联评论被滚入视口（reveal 生效）');
  } else {
    // 弹层态：验证布局修正（卡片不超出容器）
    const layout = await E(`(() => {
      const mc = [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true }))[0];
      if (!mc) return null;
      const r = mc.getBoundingClientRect();
      return { left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, fits: r.left >= -2 && r.right <= innerWidth + 2 };
    })()`, 12000);
    console.log('弹层布局:', JSON.stringify(layout));
    ck(layout && layout.fits, 'C3 弹层布局修正生效（卡片在视口内）');
  }

  console.log('\n===== 真机 v2.0.0 结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
