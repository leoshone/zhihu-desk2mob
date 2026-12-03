// homev.js — 首页版本与 WriteArea 状态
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
  const expr = `(() => ({
    v: window.__z2mVersion,
    wa: !!document.querySelector('.WriteArea'),
    path: location.pathname,
    log: (window.__z2mLog || []).filter(l => l.includes('fitIdea')),
  }))()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
