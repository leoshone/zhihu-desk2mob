// v226rb2.js — 在用户当前打开的知乎页（1998346196）验证回滚后的 v2.2.6 样式
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const fs = require('fs');
const ADB = 'adb';
const run = c => { try { execSync(c, { timeout: 12000, stdio: 'ignore' }); } catch (e) {} };
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
(async () => {
  run(`${ADB} start-server`);
  run(`${ADB} -s dbcf6861 forward tcp:9222 localabstract:chrome_devtools_remote`);
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('zhihu.com/question') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no zhihu tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await api.send('Page.reload', {}, sid);
  await C.sleep(15000);
  const v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 9000);
  console.log('v =', v);

  // 进评论 → 进线程（用户当前页面）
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

  // 样式核对（v2.2.6 应为 rgba(255,255,255,.55) 白 55% 无 blur、黑14%描边、#444 文字）
  const chk = await T(C.evalJson(api, `(() => {
    const out = {};
    const x = document.querySelector('button[aria-label="关闭"]');
    if (x) { const cs = getComputedStyle(x); out.x = { bg: cs.backgroundColor, blur: cs.backdropFilter || 'none', color: cs.color }; }
    const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
    const b = svg ? svg.parentElement.parentElement : null;
    if (b) { const cs = getComputedStyle(b); out.back = { bg: cs.backgroundColor, blur: cs.backdropFilter || 'none', color: cs.color }; }
    return out;
  })()`, sid), 10000);
  console.log(JSON.stringify(chk, null, 1));

  const shot = await api.send('Page.captureScreenshot', { format: 'png' }, sid);
  fs.writeFileSync('D:/AiSpaces/Work/2026-11-23-17-23-39/_tmp-shots/v226-rolled.png', Buffer.from(shot.data, 'base64'));
  console.log('saved v226-rolled.png');
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
