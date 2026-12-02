// diag3.js — 真机脚本注入诊断
'use strict';
const C = require('./cdp-local');
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  // 选标题正常的 tab（www.zhihu.com 是错误页）
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (z) console.log('tab title:', z.title);
  if (!z) { console.log('no tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  const expr = `(() => ({
    v: window.__z2mVersion || null,
    style: !!document.getElementById('z2m-style'),
    title: document.title.slice(0, 30),
    hasCm: [...document.querySelectorAll('button')].some(b => (b.textContent || '').includes('条评论')),
    err: document.body.innerText.includes('ERR_'),
  }))()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 9000))]);
  console.log(JSON.stringify(r));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 70)); process.exit(1); });
