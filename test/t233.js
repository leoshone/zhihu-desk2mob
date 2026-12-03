// t233.js — 刷新首页后量 transform（安全判据版）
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
  await api.send('Page.reload', {}, sid);
  await C.sleep(16000);
  const expr = `(() => {
    const a = document.querySelector('.WriteArea');
    if (!a) return { v: window.__z2mVersion, wa: false };
    const norm = t => (t || '').replace(/[\\s\\u200b\\u200c\\u200d\\ufeff]+/g, ' ').trim();
    const btn = [...a.querySelectorAll('button')].find(b => norm(b.innerText) === '发想法');
    const row = [...a.querySelectorAll('div')].find(d => {
      const cs = getComputedStyle(d);
      if (cs.display !== 'flex') return false;
      const k = [...d.children];
      if (k.length < 4 || k.length > 8) return false;
      const tt = (d.innerText || '').replace(/[\\u200b\\u200c\\u200d\\ufeff]/g, '').replace(/\\s/g, '');
      return tt.length <= 2;
    });
    const btnBr = btn ? btn.getBoundingClientRect() : null;
    const rowR = row ? row.getBoundingClientRect() : null;
    return {
      v: window.__z2mVersion,
      btnT: btn ? getComputedStyle(btn).transform : 'no-btn',
      btnR: btnBr ? [Math.round(btnBr.left), Math.round(btnBr.right)] : null,
      rowT: row ? getComputedStyle(row).transform : 'no-row',
      rowL: rowR ? Math.round(rowR.left) : null,
      rowR2: rowR ? Math.round(rowR.right) : null,
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
