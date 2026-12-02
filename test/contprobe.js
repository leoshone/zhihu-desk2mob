// contprobe.js — 查「‹ 评论回复」按钮容器与头部条的定位/结构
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
    const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
    if (!svg) return null;
    const cont = svg.closest('[class*="css-"]') && svg.parentElement.parentElement;
    const r1 = cont.getBoundingClientRect(); const cs = getComputedStyle(cont);
    const header = cont.parentElement; const r2 = header.getBoundingClientRect(); const cs2 = getComputedStyle(header);
    return {
      contRect: [Math.round(r1.left), Math.round(r1.top), Math.round(r1.width), Math.round(r1.height)],
      contPos: cs.position,
      contText: (cont.textContent || '').slice(0, 14),
      headerRect: [Math.round(r2.left), Math.round(r2.top), Math.round(r2.width), Math.round(r2.height)],
      headerPos: cs2.position,
      headerCls: String(header.className).slice(0, 32),
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
