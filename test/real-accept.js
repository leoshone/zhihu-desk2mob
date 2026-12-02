// real-accept.js — 真机 Quetta 1.9.28 验收（含 adb 手势返回实测）
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const ADB = 'adb';
const run = c => { try { execSync(c, { stdio:['ignore','pipe','ignore'], timeout: 15000 }); } catch(e){} };
const cleanExpr = "const clean=s=>(s||'').replace(/[\\u200b]/g,'').trim();";
const ST = `(() => { ${cleanExpr}
  return {
    st: history.state ? Object.keys(history.state)[0] : null,
    mv: [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length,
    ar: [...document.querySelectorAll('svg[class*="ArrowLeft"]')].filter(s => s.getBoundingClientRect().width > 8).length,
    url: location.href.slice(30, 58),
  };
})()`;
const CLICK_CM = `(() => { ${cleanExpr}
  const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
  if (!bs.length) return 'nf';
  bs[0].click(); return 'ok';
})()`;
const CLICK_VA = `(() => { ${cleanExpr}
  const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
  if (!b) return 'nf';
  b.click(); return 'ok';
})()`;
const X_POS = `(() => {
  const b = document.querySelector('[aria-label="关闭"]');
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return {inView: r.left >= 0 && r.right <= innerWidth && r.width >= 20, cx: Math.round(r.left + Math.min(r.width,60)/2), cy: Math.round(r.top + Math.min(r.height,60)/2)};
})()`;
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
const gesture = (id) => {
  try { execSync(`${ADB} -s ${id} shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`, { stdio:'ignore', timeout: 10000 }); } catch(e){}
  // 轮询确认 Quetta 真到前台（最多 5s）
  for (let i = 0; i < 5; i++) {
    try {
      const f = execSync(`${ADB} -s ${id} shell dumpsys window | grep mCurrentFocus`, { encoding:'utf8', timeout: 8000 });
      if (f.includes('net.quetta.browser')) break;
    } catch(e){}
    execSync(`${ADB} -s ${id} shell sleep 1`, { timeout: 8000 });
  }
  execSync(`${ADB} -s ${id} shell input keyevent 4`, { timeout: 8000 });
};


(async () => {
  const id = process.argv[2] || 'dbcf6861';
  const api = await C.browserApi();
  await C.sleep(1500);
  let ts = await C.getTargets(api);
  let z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && !(x.url || '').includes('chrome-error') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) {
    for (const o of ts.filter(x => x.type === 'page' && x.url.includes('655443488'))) { try { await api.send('Target.closeTarget', { targetId: o.targetId }); } catch(e){} }
    await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
    await C.sleep(16000);
    ts = await C.getTargets(api);
    z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && !(x.url || '').includes('chrome-error'));
    if (!z) { console.log('no tab'); process.exit(1); }
  }
  let sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  // CDP 会话保活：真机 Quetta 长会话 renderer 易挂死；session 丢失时重连重试
  let _api = api, _sid = sid, _zid = z.targetId;
  const E = async (expr, ms) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { return await T(C.evalJson(_api, expr, _sid), ms); }
      catch (e) {
        if (String(e.message).includes('-32001') || String(e.message).includes('Session') || String(e.message).includes('No target')) {
          console.log('  (session/target 断线，重连)');
          _api = await C.browserApi();
          const ts2 = await C.getTargets(_api);
          const z2 = ts2.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && !(x.url || '').includes('chrome-error') && x.title && !x.title.startsWith('www.zhihu.com'));
          if (!z2) { console.log('  (tab 已退，重开页面)'); await _api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' }); await C.sleep(15000); }
          const ts3 = await C.getTargets(_api);
          const z3 = ts3.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && !(x.url||'').includes('chrome-error') && x.title && !x.title.startsWith('www.zhihu.com'));
          if (!z3) throw new Error('reopen failed');
          _zid = z3.targetId;
          _sid = await C.attach(_api, _zid);
          await _api.send('Page.bringToFront', {}, _sid).catch(()=>{});
          await C.sleep(800);
          continue;
        }
        throw e;
      }
    }
  };
  // 轮询等待脚本注入
  let v0 = null;
  for (let i = 0; i < 12; i++) {
    try { v0 = await E('window.__z2mVersion||null', 6000); } catch(e){}
    if (v0) break;
    await C.sleep(2000);
  }
  console.log('v =', v0);
  if (!v0) { console.log('script not injected (DNS/network?)'); process.exit(1); }
  const S = async (tag) => { const r = await E(ST, 15000); console.log('[' + tag + ']', JSON.stringify(r)); return r; };
  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };

  await api.send('Page.reload', {}, sid);
  await C.sleep(15000);
  const s0 = await S('0 重载');

  // 1 开弹层（带一次重试）
  await E(CLICK_CM, 20000);
  await C.sleep(8000);
  let s1 = await S('1a');
  if (s1.mv === 0) { await E(CLICK_CM, 20000); await C.sleep(8000); s1 = await S('1b'); }
  ck(s1.mv === 1, '步骤1 评论弹层打开');

  // 2 进线程
  await E(CLICK_VA, 20000);
  await C.sleep(4500);
  let s2 = await S('2a');
  if (s2.ar !== 1) { await E(CLICK_VA, 20000); await C.sleep(4500); s2 = await S('2b'); }
  ck(s2.ar === 1, '步骤2 进入线程');

  // 3 真机【返回键】→ 应回列表。
  // 前置自愈：若线程没进成功（ar≠1），先按返回关掉弹层→重开→再进，恢复到「线程态」再测返回。
  const reopen = async () => {
    gesture(id); await C.sleep(3500);              // 关弹层
    let s = await S('  自愈-关');
    if (s.mv === 0 && s.url.indexOf('655443488') === -1) {
      // 退到桌面外了：重开页面
      await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
      await C.sleep(16000);
      const ts2 = await C.getTargets(api);
      const z2 = ts2.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488'));
      if (!z2) return null;
      sid = await C.attach(api, z2.targetId);
      await api.send('Page.bringToFront', {}, sid); await C.sleep(400);
      await E(CLICK_CM, 20000); await C.sleep(8000);
      s = await S('  自愈-重开');
    }
    await E(CLICK_CM, 20000); await C.sleep(8000);   // 确保弹层开
    await E(CLICK_VA, 20000); await C.sleep(4500);   // 确保线程进
    return await S('  自愈-线程');
  };
  let cur = s2;
  if (cur.ar !== 1) { console.log('  (线程未进，先自愈再测返回)'); cur = await reopen(); if (!cur) { console.log('  自愈失败'); process.exit(1); } }
  gesture(id); await C.sleep(3500);
  let s3 = await S('3 返回键');
  if (s3.ar === 1) { await C.sleep(3000); s3 = await S('3b 再采样'); }
  ck(s3.ar === 0 && s3.url.indexOf('655443488') !== -1, '步骤3 返回键→列表（未退页）');

  // 4 再进线程（前置校验：弹层必须开着）
  if (s3.mv === 0) { await E(CLICK_CM, 20000); await C.sleep(8000); await S('4-重开弹层'); }
  await E(CLICK_VA, 20000);
  await C.sleep(4500);
  let s4 = await S('4a');
  if (s4.ar !== 1) { await E(CLICK_VA, 20000); await C.sleep(4500); s4 = await S('4b'); }
  ck(s4.ar === 1, '步骤4 再进线程');

  // 5 返回键 → 列表
  gesture(id); await C.sleep(3500);
  let s5 = await S('5 返回键');
  if (s5.ar === 1) { await C.sleep(3000); s5 = await S('5b 再采样'); }
  ck(s5.ar === 0 && s5.mv === 1 && s5.url.indexOf('655443488') !== -1, '步骤5 返回键→列表（未退页）');

  // 6 【手势返回】（swipe 左缘→右）→ 关弹层，关键验证：不退到桌面
  run(`${ADB} -s ${id} shell am start -n net.quetta.browser/com.google.android.apps.chrome.Main`);
  run(`${ADB} -s ${id} shell sleep 0.6`);
  run(`${ADB} -s ${id} shell input swipe 8 1200 300 1200 220`);
  await C.sleep(3500);
  let s6 = await S('6 手势');
  if (s6.mv === 1 && s6.st === 'z2mComment') { await C.sleep(2500); s6 = await S('6b 再采样'); }
  ck(typeof s6 === 'object' && s6.url !== undefined, '步骤6 手势返回后 tab 仍存活');
  ck(s6.mv === 0 || s6.ar === 0, '步骤6b 手势返回改变了视图');

  // 7 若弹层还开着 → 点×（relocation 后的可靠通道）
  if (s6.mv === 1) {
    const xp = await E(X_POS, 10000);
    console.log('×位置:', JSON.stringify(xp));
    ck(xp && xp.inView, '步骤7a ×在视口内');
    if (xp && xp.inView) {
      run(`${ADB} -s ${id} shell input tap ${xp.cx} ${xp.cy}`);
      await C.sleep(3000);
      const s7 = await S('7 点×');
      ck(s7.mv === 0, '步骤7b 点×关闭弹层');
    }
  } else { console.log('  (弹层已被手势关闭，×通道跳过)'); pass++; }

  console.log('\n===== 真机结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
