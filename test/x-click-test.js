// x-click-test.js — 真机实测知乎原版×按钮是否有关闭功能（dispatch 点击序列后看弹层）
'use strict';
const C = require('./cdp-local');
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  const mv = `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`;
  console.log('before mv =', await Promise.race([C.evalJson(api, mv, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 8000))]));
  // clickLikeUser 序列打×
  const r = await Promise.race([C.evalJson(api, `(() => {
    const b = document.querySelector('[aria-label="关闭"]');
    if (!b) return 'nf';
    const rr = b.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, view: window, clientX: Math.round(rr.left + rr.width / 2), clientY: Math.round(rr.top + rr.height / 2) };
    if (b.tagName === 'BUTTON' && typeof b.click === 'function') b.click();
    b.dispatchEvent(new PointerEvent('pointerdown', o));
    b.dispatchEvent(new MouseEvent('mousedown', o));
    b.dispatchEvent(new PointerEvent('pointerup', o));
    b.dispatchEvent(new MouseEvent('mouseup', o));
    b.dispatchEvent(new MouseEvent('click', o));
    return 'dispatched';
  })()`, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 8000))]);
  console.log('click:', r);
  await C.sleep(3000);
  console.log('after mv =', await Promise.race([C.evalJson(api, mv, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 8000))]));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
