// probe-len.js — 前提①实测：知乎在评论/线程态压不压历史帧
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
  const len = () => T(C.evalJson(api, 'history.length', sid), 8000);
  const st = () => T(C.evalJson(api, 'JSON.stringify(history.state)', sid), 8000);
  console.log('初始 len =', await len(), '| state =', await st());
  // 开评论
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  await C.sleep(8000);
  console.log('评论后 len =', await len(), '| state =', await st());
  // 进线程弹层
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, sid), 20000);
  await C.sleep(6000);
  console.log('线程后 len =', await len(), '| state =', await st());
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
