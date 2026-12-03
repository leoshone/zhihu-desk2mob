// t232.js — 诊断 fitIconRow 判据在哪一步拦截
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
    const a = document.querySelector('.WriteArea');
    if (!a) return { v: window.__z2mVersion, wa: false };
    const dbg = [];
    [...a.querySelectorAll('div')].forEach(d => {
      if (dbg.length >= 5) return;
      const cs = getComputedStyle(d);
      const k = [...d.children];
      if (k.length < 4 || k.length > 8) return;
      const tlen = (d.innerText || '').replace(/[\\u200b\\u200c\\u200d\\ufeff]/g, '').replace(/\\s/g, '').length;
      if (tlen > 4) return;
      dbg.push({ display: cs.display, kids: k.length, tlen, txt: (d.innerText || '').slice(0, 14) });
    });
    return { v: window.__z2mVersion, dbg };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
