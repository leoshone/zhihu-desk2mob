// v22-check.js — v2.2.0 验收：进回复线程 →「‹ 评论回复」应在底部左侧、可点返回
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
  await api.send('Page.reload', {}, sid);
  await C.sleep(15000);
  const v = await Promise.race([C.evalJson(api, 'window.__z2mVersion||null', sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log('v =', v);
  if (v !== '2.2.5') { console.log('FATAL: not 2.2.5 (got ' + v + ')'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };
  const mvExpr = `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`;

  // 进评论 → 进回复线程
  const cm = await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  console.log('开评论:', cm);
  await C.sleep(8000);
  const va = await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, sid), 20000);
  console.log('进线程:', va);
  await C.sleep(6000);

  // ‹ 评论回复按钮状态
  const ar = await T(C.evalJson(api, `(() => {
    const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
    if (!svg) return null;
    const cont = svg.closest('[class*="css-"]') ? svg.parentElement.parentElement : svg.parentElement;
    const r = cont.getBoundingClientRect();
    const cs = getComputedStyle(cont);
    return {
      left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      vw: innerWidth, vh: innerHeight, pos: cs.position,
      text: (cont.textContent || '').replace(/[\\u200b]/g, '').trim().slice(0, 10),
      hitSelf: (() => { const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)); return hit ? (cont.contains(hit)) : false; })(),
    };
  })()`, sid), 12000);
  console.log('按钮状态:', JSON.stringify(ar));
  // 背景样式检查（v2.2.3：浅色半透明）
  const bg = await T(C.evalJson(api, `(() => {
    const out = {};
    const x = document.querySelector('button[aria-label="关闭"]');
    if (x) { const cs = getComputedStyle(x); out.x = { bg: cs.backgroundColor, border: cs.borderColor }; }
    const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
    const b = svg ? svg.closest('[class*="css-"]') ? svg.parentElement.parentElement : null : null;
    if (b) { const cs = getComputedStyle(b); out.back = { bg: cs.backgroundColor, border: cs.borderColor }; }
    return out;
  })()`, sid), 10000);
  console.log('背景:', JSON.stringify(bg));
  // ×图标颜色检查（v2.2.4：应为黑色系）
  const xcol = await T(C.evalJson(api, `(() => {
    const x = document.querySelector('button[aria-label="关闭"]');
    if (!x) return null;
    const svg = x.querySelector('svg');
    if (!svg) return null;
    const cs = getComputedStyle(svg);
    return { color: cs.color, fill: cs.fill, stroke: cs.stroke };
  })()`, sid), 10000);
  console.log('×图标颜色:', JSON.stringify(xcol));
  ck(xcol && xcol.color === 'rgb(68, 68, 68)', 'T0b ×图标颜色 = #444（与文字一致）');
  ck(bg && bg.x && bg.x.bg.includes('0.55') && bg.back && bg.back.bg.includes('0.55'), 'T0 两按钮浅色半透明背景 (rgba 255,255,255,.55)');
  if (!ar) { console.log('FATAL: 按钮不存在'); process.exit(1); }

  ck(ar.pos === 'fixed', 'T1 position:fixed（已钉住）');
  ck(ar.left >= 0 && ar.left <= 60, 'T2 靠左（left ≤ 60px）');
  ck(ar.top + ar.h > ar.vh - 250, 'T3 底部区域（zoom 换算含 safe-area 余量）');
  ck(ar.hitSelf, 'T4 可点（命中自身）');
  ck(ar.text.indexOf('评论回复') !== -1, 'T5 文本正确（评论回复）');
  // 顶部空白检查：头部条应已塌缩（可见高 <20px）
  const hdH = await T(C.evalJson(api, `(() => {
    const ms = [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const m = ms.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0];
    if (!m) return null;
    let best = null;
    for (const h of m.querySelectorAll('.css-1onritu')) { const r = h.getBoundingClientRect(); if (!best || r.height > best) best = r.height; }
    return best === null ? null : Math.round(best);
  })()`, sid), 10000);
  console.log('头部条可见高:', hdH);
  ck(hdH !== null && hdH < 20, 'T5b 头部空壳已塌缩（<20px）');

  // 对齐检查：×按钮与‹回复按钮同排（bot 差 ≤ 40px，zoom 换算余量）
  const xr = await T(C.evalJson(api, `(() => {
    const b = document.querySelector('button[aria-label="关闭"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { l: Math.round(r.left), bot: Math.round(r.bottom), cx: Math.round(r.left + r.width / 2) };
  })()`, sid), 10000);
  console.log('×按钮:', JSON.stringify(xr), '| ‹回复 bot:', ar.bot);
  const backBot = ar.top + ar.h; const botDiff = xr ? Math.abs(xr.bot - backBot) : 999;
  ck(botDiff <= 40, 'T3b 两按钮底部对齐（bot 差 ' + botDiff + 'px）');

  // CDP 点击 → 应回到评论列表（弹层还在，线程收起）
  await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: Math.round(ar.left + ar.w / 2), y: Math.round(ar.top + ar.h / 2), button: 'left', clickCount: 1 }, sid);
  await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: Math.round(ar.left + ar.w / 2), y: Math.round(ar.top + ar.h / 2), button: 'left', clickCount: 1 }, sid);
  await C.sleep(3500);
  const arrowGone = await T(C.evalJson(api, `(() => {
    const svgs = [...document.querySelectorAll('svg[class*="ArrowLeft"]')].filter(s => { const r = s.getBoundingClientRect(); return r.width > 8; });
    return svgs.length === 0;
  })()`, sid), 10000);
  console.log('点击后箭头消失:', arrowGone);
  ck(arrowGone, 'T6 点按钮返回列表（线程视图收起）');

  console.log('\n===== v2.2.0 结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
