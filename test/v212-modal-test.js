// v212-modal-test.js — v2.1.3 弹层态专项：原版×是否被钉到底部中间、点击是否生效
'use strict';
const C = require('./cdp-local');
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no healthy tab'); process.exit(1); }
  let sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  // 确认版本
  const v = await Promise.race([C.evalJson(api, 'window.__z2mVersion||null', sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 8000))]);
  console.log('v =', v);
  if (v !== '2.1.3') { console.log('FATAL: not 2.1.3 (got ' + v + ')'); process.exit(1); }
  // 确认样式表已注入
  const styleIn = await Promise.race([C.evalJson(api, '!!document.getElementById("z2m-close-bottom-style")', sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 8000))]);
  console.log('style installed =', styleIn);

  // 确保弹层开着（先点 N 条评论滚到评论区，再点查看全部；均带重试）
  const CLICK_CM = `(() => {
    const clean = s => (s || '').replace(/[\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\d+\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`;
  const CLICK_VA = `(() => {
    const clean = s => (s || '').replace(/[\\\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`;
  // 先滚到第一个可见评论按钮处（虚拟列表渲染），再点
  let r0 = 'nf';
  for (let i = 0; i < 6; i++) {
    r0 = await Promise.race([C.evalJson(api, CLICK_CM, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 12000))]);
    console.log('开评论 try', i, r0);
    if (r0 === 'ok') break;
    // nf → 逐屏往下滚，让虚拟列表渲染出评论按钮
    await Promise.race([C.evalJson(api, 'window.scrollBy(0, Math.round(innerHeight * 0.9)); Math.round(scrollY)', sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 12000))]);
    await C.sleep(4000);
  }
  await C.sleep(8000);
  for (let i = 0; i < 3; i++) {
    r0 = await Promise.race([C.evalJson(api, CLICK_VA, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 12000))]);
    console.log('进线程 try', i, r0);
    if (r0 === 'ok') break;
    await C.sleep(4000);
  }
  await C.sleep(6000);

  const mvExpr = `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`;
  const mv = await T(C.evalJson(api, mvExpr, sid), 10000);
  console.log('mv =', mv);
  if (mv !== 1) { console.log('FATAL: 弹层未开'); process.exit(1); }

  // ×状态（应被 CSS 钉到底部中间）
  const xr = await T(C.evalJson(api, `(() => {
    const b = document.querySelector('[aria-label="关闭"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return {
      left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      vw: innerWidth, vh: innerHeight, pos: cs.position, leftCss: cs.left,
      hitSelf: (() => { const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)); return hit ? (hit === b || b.contains(hit)) : false; })(),
    };
  })()`, sid), 12000);
  console.log('×状态:', JSON.stringify(xr));
  if (!xr) { console.log('FATAL: ×不存在'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };
  const cx = Math.round(xr.left + xr.w / 2), cy = Math.round(xr.top + xr.h / 2);
  ck(xr.pos === 'fixed', 'M1 position:fixed（被钉住）');
  ck(xr.leftCss === '50%', 'M2 left:50%（水平居中锚点）');
  ck(Math.abs(cx - xr.vw / 2) <= 30, 'M3 视觉水平居中');
  ck(xr.top > xr.vh - 200, 'M4 底部区域');
  ck(xr.hitSelf, 'M5 可点（命中自身）');

  // CDP 点击验证关闭功能
  await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 }, sid);
  await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 }, sid);
  await C.sleep(3000);
  const mv2 = await T(C.evalJson(api, mvExpr, sid), 10000);
  console.log('点×后 mv =', mv2);
  ck(mv === 1 && mv2 === 0, 'M6 点击×关闭弹层');

  console.log('\n===== v2.1.2 弹层态结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
