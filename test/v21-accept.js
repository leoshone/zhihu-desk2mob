// v21-accept.js — v2.1.0 验收：×在底部中间、可见可点、点击关弹层
'use strict';
const C = require('./cdp-local');
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);

(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  // 清旧 tab 开新 tab
  const ts0 = await C.getTargets(api);
  for (const o of ts0.filter(x => x.type === 'page' && (x.url || '').includes('655443488'))) {
    try { await api.send('Target.closeTarget', { targetId: o.targetId }); } catch (e) {}
  }
  await C.sleep(1000);
  await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });
  let sid = null;
  let v = null;
  for (let i = 0; i < 18; i++) {
    await C.sleep(2000);
    const ts = await C.getTargets(api);
    const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
    if (!z) continue;
    try {
      if (!sid || z.targetId !== sid) { sid = await C.attach(api, z.targetId); }
      v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 6000);
      if (v === '2.1.0') break;
    } catch (e) { sid = null; }
  }
  console.log('v =', v);
  if (v !== '2.1.0') { console.log('FATAL'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };

  // 开弹层
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  await C.sleep(8000);

  const mv = `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`;
  const mv0 = await T(C.evalJson(api, mv, sid), 10000);
  console.log('弹层 mv =', mv0);

  // ×按钮位置检查
  const xr = await T(C.evalJson(api, `(() => {
    const b = document.querySelector('[aria-label="关闭"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return {
      left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      vw: innerWidth, vh: innerHeight,
      pos: cs.position, pinned: b.dataset.z2mBottom === '1',
      hitSelf: (() => { const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)); return hit ? (hit === b || b.contains(hit)) : false; })(),
    };
  })()`, sid), 12000);
  console.log('×位置:', JSON.stringify(xr));

  const cx = xr ? Math.round(xr.left + xr.w / 2) : 0;
  const cy = xr ? Math.round(xr.top + xr.h / 2) : 0;
  ck(xr && xr.pinned, 'V1 ×按钮已钉住（dataset 标记）');
  ck(xr && xr.pos === 'fixed', 'V2 position:fixed');
  ck(xr && Math.abs(cx - xr.vw / 2) <= 30, 'V3 水平居中（中心偏差≤30px）');
  ck(xr && xr.top > xr.vh - 200, 'V4 在底部区域（距底 <200px）');
  ck(xr && xr.left >= 0 && xr.right !== undefined, 'V5 在视口内');
  ck(xr && xr.hitSelf, 'V6 命中测试命中自身（可点、未被遮挡）');

  // adb tap 点击×
  const { execSync } = require('child_process');
  try { execSync(`adb -s dbcf6861 shell input tap ${cx} ${cy}`, { timeout: 10000 }); } catch (e) {}
  await C.sleep(3000);
  const mv1 = await T(C.evalJson(api, mv, sid), 10000);
  console.log('点×后 mv =', mv1);
  ck(mv0 === 1 && mv1 === 0, 'V7 点×关闭弹层');

  // 关闭后再开，确认样式持久（知乎重渲染不重置）
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  await C.sleep(8000);
  const xr2 = await T(C.evalJson(api, `(() => {
    const b = document.querySelector('[aria-label="关闭"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { pinned: b.dataset.z2mBottom === '1', cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) };
  })()`, sid), 12000);
  console.log('重开后×:', JSON.stringify(xr2));
  ck(xr2 && xr2.pinned && Math.abs(xr2.cx - xr.vw / 2) <= 30 && xr2.cy > xr.vh - 200, 'V8 重开后仍在底部中间');

  console.log('\n===== v2.1.0 真机结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
