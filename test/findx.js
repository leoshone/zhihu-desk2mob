// findx.js — 弹层开着时，几何搜索右上角外侧的 × 元素（用户指认的原版按钮）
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
    const m = [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true }))[0];
    if (!m) return { err: 'no modal' };
    const mr = m.getBoundingClientRect();
    const cands = [];
    const walk = (el) => {
      for (const c of el.children) {
        const r = c.getBoundingClientRect();
        if (r.width > 10 && r.height > 10 && (r.left > mr.right - 40 || r.top < mr.top + 10)) {
          cands.push({
            tag: c.tagName,
            cls: String(c.className && c.className.baseVal !== undefined ? c.className.baseVal : c.className).slice(0, 46),
            aria: c.getAttribute && c.getAttribute('aria-label'),
            rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
          });
        }
        walk(c);
      }
    };
    walk(m);
    // 弹层树之外的兄弟/父层（×可能在弹层容器的兄弟节点）
    const outside = [];
    let p = m.parentElement;
    for (let d = 0; d < 3 && p; d++, p = p.parentElement) {
      for (const c of p.querySelectorAll(':scope > * > *, :scope > *')) {
        if (m.contains(c)) continue;
        const r = c.getBoundingClientRect();
        if (r.width > 10 && r.height > 10 && r.left > mr.right - 60 && r.top < mr.top + 200) {
          outside.push({ tag: c.tagName, cls: String(c.className && c.className.baseVal !== undefined ? c.className.baseVal : c.className).slice(0, 46), aria: c.getAttribute && c.getAttribute('aria-label'), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] });
        }
      }
      if (outside.length) break;
    }
    return { modalRect: [Math.round(mr.left), Math.round(mr.top), Math.round(mr.width), Math.round(mr.height)], inTop: cands.slice(0, 8), outside: outside.slice(0, 6) };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r, null, 1).slice(0, 1600));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
