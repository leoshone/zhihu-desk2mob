// glass-shot.js — 进线程态截图两按钮新玻璃样式
'use strict';
const C = require('./cdp-local');
const fs = require('fs');
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no healthy tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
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

  const shot = await api.send('Page.captureScreenshot', { format: 'png' }, sid);
  fs.writeFileSync('D:/AiSpaces/Work/2026-11-23-17-23-39/_tmp-shots/glass-now.png', Buffer.from(shot.data, 'base64'));
  console.log('saved glass-now.png');

  // 样式核对
  const chk = await T(C.evalJson(api, `(() => {
    const out = {};
    const x = document.querySelector('button[aria-label="关闭"]');
    if (x) { const cs = getComputedStyle(x); out.x = { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter, color: cs.color, border: cs.borderColor }; }
    const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
    const b = svg ? svg.parentElement.parentElement : null;
    if (b) { const cs = getComputedStyle(b); out.back = { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter, color: cs.color }; }
    return out;
  })()`, sid), 10000);
  console.log(JSON.stringify(chk, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
