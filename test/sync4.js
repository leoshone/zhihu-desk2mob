// sync4.js — 刷新首页（加载 v2.3.1），自动点开输入框，验证展开态「同步到圈子」被隐藏
'use strict';
const C = require('./cdp-local');
const fs = require('fs');
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').startsWith('https://www.zhihu.com') && !(x.url || '').includes('/question') && x.title && !x.title.startsWith('www'));
  if (!z) { console.log('no home tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await api.send('Page.reload', {}, sid);
  await C.sleep(16000);
  const v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 9000);
  console.log('v =', v);

  // 点输入框（textarea 或 contenteditable）展开
  await T(C.evalJson(api, `(() => {
    const a = document.querySelector('.WriteArea');
    if (!a) return 'no area';
    const t = a.querySelector('textarea, [contenteditable="true"], input');
    if (t) { t.click(); t.focus && t.focus(); return 'clicked ' + t.tagName; }
    return 'nf';
  })()`, sid), 15000);
  await C.sleep(5000);

  // 验证：还有没有可见的「同步到圈子」
  const chk = await T(C.evalJson(api, `(() => {
    const vis = [];
    [...document.querySelectorAll('div,span,label')].forEach(e => {
      if ((e.textContent || '').trim() !== '同步到圈子' || e.children.length > 1) return;
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none') {
        // 只算自身可见的（父链已隐藏的 rect 也会非 0？display:none 链上 rect 为 0）
        vis.push([Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]);
      }
    });
    return { visibleSync: vis, v: window.__z2mVersion };
  })()`, sid), 12000);
  console.log(JSON.stringify(chk, null, 1));

  const shot = await api.send('Page.captureScreenshot', { format: 'png' }, sid);
  fs.writeFileSync('D:/AiSpaces/Work/2026-11-23-17-23-39/_tmp-shots/sync-expanded.png', Buffer.from(shot.data, 'base64'));
  console.log('saved sync-expanded.png');
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
