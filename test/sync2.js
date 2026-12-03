// sync2.js — 找展开态输入框下的「同步到圈子」元素（用户已在真机点开）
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
    const all = [...document.querySelectorAll('div,span,label')].filter(e => (e.textContent || '').trim() === '同步到圈子' && e.children.length <= 1);
    return all.slice(0, 4).map(e => {
      const r = e.getBoundingClientRect();
      const p = e.closest('.WriteArea') ? 'in-WriteArea' : String((e.parentElement && e.parentElement.className) || '').slice(0, 24);
      return { tag: e.tagName, cls: String(e.className).slice(0, 26), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], where: p };
    });
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 10000))]);
  console.log(JSON.stringify(r, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
