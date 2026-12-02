// v23-check.js — v2.3.0 返回键翻译层验收
// 路径：进评论 → 进线程 → 真返回键（应回列表不退页）→ 再进线程 → 返回键 → 真手势
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const ADB = 'adb';
const run = c => { try { execSync(c, { timeout: 12000, stdio: 'ignore' }); } catch (e) {} };
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
const gesture = () => {
  try { execSync(`${ADB} -s dbcf6861 shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`, { stdio: 'ignore', timeout: 10000 }); } catch (e) {}
  for (let i = 0; i < 5; i++) {
    try {
      const f = execSync(`${ADB} -s dbcf6861 shell dumpsys window`, { encoding: 'utf8', timeout: 8000, maxBuffer: 4e6 });
      if (f.includes('mCurrentFocus') && f.split('mCurrentFocus')[1].includes('net.quetta.browser')) break;
    } catch (e) {}
    run(`${ADB} -s dbcf6861 shell sleep 1`);
  }
  run(`${ADB} -s dbcf6861 shell input keyevent 4`);
};
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no healthy tab'); process.exit(1); }
  let sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await api.send('Page.reload', {}, sid);
  await C.sleep(15000);
  const v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 9000);
  console.log('v =', v);
  if (v !== '2.3.0') { console.log('FATAL: not 2.3.0 (got ' + v + ')'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };
  const arrowVisible = () => T(C.evalJson(api, `(() => {
    const svgs = [...document.querySelectorAll('svg[class*="ArrowLeft"]')].filter(s => { const r = s.getBoundingClientRect(); return r.width > 8; });
    return svgs.length;
  })()`, sid), 10000);
  const state = () => T(C.evalJson(api, `(() => ({ len: history.length, st: history.state ? Object.keys(history.state)[0] : null }))()`, sid), 8000);
  const enterThread = async (tag) => {
    await T(C.evalJson(api, `(() => {
      const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
      const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
      if (!bs.length) return 'nf';
      bs[0].click(); return 'ok';
    })()`, sid), 20000);
    await C.sleep(8000);
    const r = await T(C.evalJson(api, `(() => {
      const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
      const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
      if (b) { b.click(); return 'ok'; }
      return 'nf';
    })()`, sid), 20000);
    await C.sleep(6000);
    const n = await arrowVisible();
    console.log('[' + tag + '] 箭头可见 =', n, '(进线程' + (n >= 1 ? '成功' : '失败') + ')');
    return n >= 1;
  };

  const s0 = await state();
  console.log('初始:', JSON.stringify(s0));
  ck(s0.st === 'z2mAnchor', 'A0 锚点帧已建（state=z2mAnchor）');

  // ---- 路径1：线程态按返回键 → 应回列表不退页 ----
  if (!(await enterThread('P1'))) { console.log('FATAL: 进线程失败'); process.exit(1); }
  const st1 = await state();
  console.log('线程态:', JSON.stringify(st1));
  gesture(); await C.sleep(4000);
  const alive1 = !!(await (async () => { const t = await C.getTargets(api); return t.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com')); })());
  console.log('返回键后 tab 存活:', alive1);
  ck(alive1, 'P1a 返回键后不退页');
  if (alive1) {
    const n1 = await arrowVisible();
    console.log('返回键后箭头可见:', n1);
    ck(n1 === 0, 'P1b 返回键收起线程（翻译成点‹评论回复）');
    const st2 = await state();
    console.log('补帧后:', JSON.stringify(st2));
    ck(st2.st === 'z2mAnchor', 'P1c 锚点帧已补回');
  }

  // ---- 路径2：再进线程 → 真手势返回 → 同样应回列表 ----
  if (alive1 && (await enterThread('P2'))) {
    run(`${ADB} -s dbcf6861 shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`);
    await C.sleep(1500);
    run(`${ADB} -s dbcf6861 shell input swipe 8 1200 300 1200 220`);
    await C.sleep(4000);
    const alive2 = !!(await (async () => { const t = await C.getTargets(api); return t.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com')); })());
    console.log('手势后 tab 存活:', alive2);
    ck(alive2, 'P2a 手势返回不退页');
    if (alive2) {
      const n2 = await arrowVisible();
      ck(n2 === 0, 'P2b 手势收起线程');
    }
  }

  console.log('\n===== v2.3.0 结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
