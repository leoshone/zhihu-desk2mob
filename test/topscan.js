// topscan.js — 线程态逐层扫弹框顶部结构，找空白来源
'use strict';
const C = require('./cdp-local');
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
  // 进线程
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

  // 从弹框顶开始逐层列出前 400px 内的元素（找空白来源）
  const expr = `(() => {
    const m = [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true }))[0];
    if (!m) return { err: 'no modal' };
    const rows = [];
    const walk = (el, depth) => {
      if (depth > 8 || rows.length > 26) return;
      for (const c of el.children) {
        const r = c.getBoundingClientRect();
        if (r.height > 0 && r.top < 420 && r.top >= -20) {
          rows.push({
            d: depth, tag: c.tagName,
            cls: String(c.className && c.className.baseVal !== undefined ? c.className.baseVal : c.className).slice(0, 30),
            t: Math.round(r.top), h: Math.round(r.height),
          });
        }
        walk(c, depth + 1);
      }
    };
    walk(m, 0);
    const mr = m.getBoundingClientRect();
    return { modalTop: Math.round(mr.top), rows };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1).slice(0, 2200));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
