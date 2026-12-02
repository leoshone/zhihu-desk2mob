// topscan2.js — 深挖 css-1onritu（高135 的头部条）内部结构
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
  // 确认线程开着（若没有先进入）
  let mv = await T(C.evalJson(api, `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`, sid), 10000);
  if (mv !== 1) {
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
    mv = await T(C.evalJson(api, `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`, sid), 10000);
  }
  console.log('mv =', mv);

  const expr = `(() => {
    const ms = [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const m = ms.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0];
    if (!m) return { err: 'no modal' };
    // 找可见的高头部条（css-1onritu 且 height>30）；没有则 fallback 列顶层结构
    const hds = [...m.querySelectorAll('.css-1onritu')].map(h => ({ h, r: h.getBoundingClientRect() })).filter(x => x.r.height > 30);
    if (!hds.length) {
      const rows = [];
      const walk = (el, d) => { if (d > 3) return; for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height > 20 && r.top < 400) rows.push({ d, tag: c.tagName, cls: String(c.className).slice(0, 28), t: Math.round(r.top), h: Math.round(r.height) }); walk(c, d + 1); } };
      walk(m, 0);
      return { fallback: rows.slice(0, 15) };
    }
    const hd = hds[0].h;
    const hr = hd.getBoundingClientRect();
    const cs = getComputedStyle(hd);
    const kids = [...hd.children].map(c => {
      const r = c.getBoundingClientRect();
      return { cls: String(c.className).slice(0, 26), t: Math.round(r.top), h: Math.round(r.height), text: (c.textContent || '').replace(/[\\u200b]/g, '').trim().slice(0, 12) };
    });
    return {
      hdRect: [Math.round(hr.left), Math.round(hr.top), Math.round(hr.width), Math.round(hr.height)],
      hdPad: cs.padding, kids,
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
