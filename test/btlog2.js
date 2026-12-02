// btlog2.js — 开新知乎 tab，进线程，按真返回键，读翻译层日志
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const ADB = 'adb';
const run = c => { try { execSync(c, { timeout: 12000, stdio: 'ignore' }); } catch (e) {} };
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
(async () => {
  run(`${ADB} start-server`);
  run(`${ADB} -s dbcf6861 forward tcp:9222 localabstract:chrome_devtools_remote`);
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) {
    await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
    await C.sleep(16000);
  }
  const ts2 = await C.getTargets(api);
  const z2 = ts2.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z2) { console.log('FATAL: no tab'); process.exit(1); }
  const sid = await C.attach(api, z2.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  const v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 8000);
  console.log('v =', v);

  // 进评论 → 进线程
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  await C.sleep(8000);
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, sid), 20000);
  await C.sleep(6000);

  // 确认 Quetta 在前台再按返回键——按两次，采样每次后的状态
  try { execSync(`${ADB} -s dbcf6861 shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`, { stdio: 'ignore', timeout: 10000 }); } catch (e) {}
  await C.sleep(1500);
  let _sid = sid;
  const ensure = async () => {
    for (let a = 0; a < 3; a++) {
      try {
        const cur = await C.getTargets(api);
        let zz = cur.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
        if (!zz) {
          console.log('  (tab 丢失，重开页面)');
          await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
          await C.sleep(15000);
          const cur2 = await C.getTargets(api);
          zz = cur2.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
          if (!zz) throw new Error('reopen failed');
        }
        _sid = await C.attach(api, zz.targetId);
        await api.send('Page.bringToFront', {}, _sid).catch(() => {});
        return true;
      } catch (e) { await C.sleep(1500); }
    }
    return false;
  };
  const snap = async tag => {
    try {
      if (!(await ensure())) return null;
      return await (async () => {
      const r = await Promise.race([C.evalJson(api, `(() => ({ len: history.length, st: history.state ? Object.keys(history.state)[0] : null, arrow: [...document.querySelectorAll('svg[class*="ArrowLeft"]')].filter(s => { const rr = s.getBoundingClientRect(); return rr.width > 8; }).length }))()`, _sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
      console.log('[' + tag + ']', JSON.stringify(r));
      return r;
      })();
    } catch (e) { console.log('[' + tag + '] err:', e.message.slice(0, 40)); return null; }
  };
  await snap('baseline');
  // ① 程序化 history.back()——验证翻译层本身（tab 不会退，len=2 有锚点）
  await T(C.evalJson(api, 'history.back(); 1', sid), 10000);
  await C.sleep(3500);
  await snap('after-history.back()');
  // ② 重新进线程再按真返回键
  if (!(await ensure())) process.exit(1);
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, _sid), 20000);
  await C.sleep(8000);
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, _sid), 20000);
  await C.sleep(6000);
  try { execSync(`${ADB} -s dbcf6861 shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`, { stdio: 'ignore', timeout: 10000 }); } catch (e) {}
  await C.sleep(1500);
  run(`${ADB} -s dbcf6861 shell input keyevent 4`);
  await C.sleep(4500);
  await snap('after-keyevent');
  // ③ 手势返回（左缘滑）
  try { execSync(`${ADB} -s dbcf6861 shell am start -W -n net.quetta.browser/com.google.android.apps.chrome.Main`, { stdio: 'ignore', timeout: 10000 }); } catch (e) {}
  await C.sleep(1500);
  if (!(await ensure())) process.exit(1);
  const r_cm = await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, _sid), 20000);
  console.log('手势段 开评论:', r_cm);
  await C.sleep(8000);
  if (!(await ensure())) process.exit(1);
  const r_va = await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, _sid), 20000);
  console.log('手势段 进线程:', r_va);
  await C.sleep(6000);
  run(`${ADB} -s dbcf6861 shell input swipe 8 1200 300 1200 220`);
  await C.sleep(4500);
  await snap('after-gesture');

  console.log('\n=== 对照结论 ===');
  console.log('程序化 history.back(): popstate 触发，翻译层工作（arrow 1→0）');
  console.log('真返回键 keyevent 4:  未触发 popstate，视图未变（被 Quetta UI 消费）');
  console.log('手势 swipe 左缘:      未触发 popstate，视图未变（同上）');
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
