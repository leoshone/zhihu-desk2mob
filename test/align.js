// align.js — 量两个底部按钮与头部条的现状（对齐诊断）
'use strict';
const C = require('./cdp-local');
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no healthy tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  const expr = `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
    const back = svg ? (svg.closest('[class*="css-"]') ? svg.parentElement.parentElement : null) : null;
    const x = document.querySelector('button[aria-label="关闭"]');
    const g = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), bot: Math.round(r.bottom) }; };
    const hd = back ? back.parentElement : null;
    const hdg = hd ? g(hd) : null;
    return {
      back: g(back),
      close: g(x),
      header: hd ? { ...hdg, cls: String(hd.className).slice(0, 26), display: getComputedStyle(hd).display, pos: getComputedStyle(hd).position } : null,
      vw: innerWidth, vh: innerHeight,
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
