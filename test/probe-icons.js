// probe-icons.js — 实测图标行与发想法按钮的精确几何（平移量定值用）
'use strict';
const C = require('./cdp-local');
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').startsWith('https://www.zhihu.com') && !(x.url || '').includes('/question') && x.title && !x.title.startsWith('www'));
  if (!z) { console.log('no home tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  const expr = `(() => {
    const norm = t => (t || '').replace(/[\\s\\u200b\\u200c\\u200d\\ufeff]+/g, ' ').trim();
    const area = document.querySelector('.WriteArea');
    if (!area) return { err: 'no WriteArea' };
    const btn = [...area.querySelectorAll('button')].find(b => norm(b.innerText) === '发想法');
    const br = btn ? btn.getBoundingClientRect() : null;
    // 找图标行：flex 行、含 4-8 个子元素、几乎无文字
    let row = null, rowRect = null, icons = null;
    area.querySelectorAll('div').forEach(d => {
      if (row) return;
      const cs = getComputedStyle(d);
      if (cs.display !== 'flex') return;
      const kids = [...d.children];
      if (kids.length < 4 || kids.length > 8) return;
      if (norm(d.innerText).replace(/\\s/g, '').length > 2) return;
      const r = d.getBoundingClientRect();
      if (r.width < 100 || r.width > innerWidth * 0.95) return;
      row = d; rowRect = r;
      icons = kids.map(k => { const kr = k.getBoundingClientRect(); return { l: Math.round(kr.left), w: Math.round(kr.width) }; });
    });
    const btnCS = btn ? getComputedStyle(btn) : null;
    const rowCS = row ? getComputedStyle(row) : null;
    return {
      vw: innerWidth,
      btn: br ? { l: Math.round(br.left), r: Math.round(br.right), w: Math.round(br.width), over: Math.round(br.right - innerWidth), transform: btnCS ? btnCS.transform : null } : null,
      row: rowRect ? { l: Math.round(rowRect.left), r: Math.round(rowRect.right), w: Math.round(rowRect.width), transform: rowCS ? rowCS.transform : null, ml: rowCS ? rowCS.marginLeft : null } : null,
      icons,
      logs: (window.__z2mLog || []).filter(l => l.includes('icon row') || l.includes('fitIdea')).slice(-4),
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
