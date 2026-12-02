// vlp.js — 查评论按钮渲染与评论区位置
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
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const all = [...document.querySelectorAll('button')].filter(b => clean(b.textContent).includes('条评论'));
    const ci = [...document.querySelectorAll('.Comments-container')].map(c => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height) }; }).filter(x => x.h > 100);
    return {
      btns: all.map(b => ({ t: clean(b.textContent), w: Math.round(b.getBoundingClientRect().width) })).slice(0, 5),
      ci, scY: Math.round(scrollY),
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
