// s214.js — 查样式表注入状态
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
    const st = document.getElementById('z2m-close-bottom-style');
    const b = document.querySelector('button[aria-label="关闭"]');
    const cs = b ? getComputedStyle(b) : null;
    return {
      styleIn: !!st,
      styleLen: st ? st.textContent.length : 0,
      styleHead: st ? st.textContent.slice(0, 80) : null,
      v: window.__z2mVersion,
      mv: [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length,
      btnPos: cs ? cs.position : null,
      btnLeft: cs ? cs.left : null,
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
