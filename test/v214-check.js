// v214-check.js — v2.1.4 简测：刷新页 → 点评论 → 看弹框×是否在底部中间、可点关闭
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

  const mvExpr = `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`;

  // 用户指定路径：刷新后直接点评论按钮（此时它在视口内）
  const r = await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok ' + clean(bs[0].textContent);
  })()`, sid), 15000);
  console.log('点评论:', r);
  await C.sleep(8000);
  const mv = await T(C.evalJson(api, mvExpr, sid), 10000);
  console.log('弹层 mv =', mv);
  if (mv !== 1) { console.log('(评论是内联态，无弹层无×——需点查看全部回复)');
    // 尝试进回复弹层
    const r2 = await T(C.evalJson(api, `(() => {
      const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
      const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
      if (b) { b.click(); return 'ok'; }
      return 'nf';
    })()`, sid), 15000);
    console.log('进回复弹层:', r2);
    await C.sleep(6000);
  }
  const mv2 = await T(C.evalJson(api, mvExpr, sid), 10000);
  console.log('弹层 mv2 =', mv2);

  // ×按钮状态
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
  if (!xr) { console.log('FAIL: ×不存在'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };
  const cx = Math.round(xr.left + xr.w / 2), cy = Math.round(xr.top + xr.h / 2);
  ck(xr.pos === 'fixed', 'M1 position:fixed（已钉住）');
  ck(Math.abs(cx - xr.vw / 2) <= 30, 'M3 水平居中');
  ck(xr.top + xr.h > xr.vh - 180, 'M4 底部区域');
  ck(xr.hitSelf, 'M5 可点');
  ck(xr.left >= 0 && xr.left + xr.w <= xr.vw, 'M6 在视口内（未超出屏幕）');

  // 点击关闭
  await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 }, sid);
  await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 }, sid);
  await C.sleep(3000);
  const mv3 = await T(C.evalJson(api, mvExpr, sid), 10000);
  console.log('点×后 mv =', mv3);
  const mvBefore = Math.max(mv, mv2);
  ck(mvBefore === 1 && mv3 === 0, 'M7 点×关闭弹框');

  console.log('\n===== v2.1.4 结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
