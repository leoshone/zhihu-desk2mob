// arrowprobe.js — 探测「‹ 评论回复」按钮真实结构（弹层态）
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
    const svgs = [...document.querySelectorAll('svg[class*="ArrowLeft"]')].filter(s => { const r = s.getBoundingClientRect(); return r.width > 4; });
    return svgs.slice(0, 3).map(s => {
      const r = s.getBoundingClientRect();
      let el = s, chain = [];
      for (let i = 0; i < 4 && el; i++) { el = el.parentElement; if (el) chain.push(el.tagName + '.' + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).slice(0, 24)); }
      const head = s.parentElement && s.parentElement.parentElement;
      return {
        svgCls: (s.getAttribute('class') || '').slice(0, 34),
        rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
        headText: (head ? head.textContent : '').slice(0, 18),
        chain,
      };
    });
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r, null, 1).slice(0, 1200));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
