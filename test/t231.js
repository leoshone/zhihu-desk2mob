// t231.js — 刷新首页后量两元素 transform + 版本 + 日志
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
      return k.length >= 4 && k.length <= 8 && (d.innerText || '').replace(/[\\u200b\\u200c\\u200d\\ufeff]/g, '').replace(/\\s/g, '').length <= 2;
    });
    return {
      v: window.__z2mVersion,
      btnT: btn ? getComputedStyle(btn).transform : 'no-btn',
      rowT: row ? getComputedStyle(row).transform : 'no-row',
      dbg,
      logs: (window.__z2mLog || []).filter(l => l.includes('icon row')).slice(-3),
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
