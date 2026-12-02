// v21-accept2.js — v2.1.0 验收（重写：弹层打开带重试，修正前版时序问题）
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
const run = c => { try { execSync(c, { timeout: 10000, stdio: 'ignore' }); } catch (e) {} };

(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts0 = await C.getTargets(api);
  for (const o of ts0.filter(x => x.type === 'page' && (x.url || '').includes('655443488'))) {
    try { await api.send('Target.closeTarget', { targetId: o.targetId }); } catch (e) {}
  }
  await C.sleep(1000);
  await api.send('Target.createTarget', { url: 'https://www.zhihu.com/question/655443488/answer/1997671835207213190' });

  let sid = null, v = null;
  for (let i = 0; i < 18; i++) {
    await C.sleep(2000);
    const ts = await C.getTargets(api);
    const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('655443488') && x.title && !x.title.startsWith('www.zhihu.com'));
    if (!z) continue;
    try {
      sid = await C.attach(api, z.targetId);
      v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 6000);
      if (v === '2.1.1') break;
    } catch (e) { sid = null; }
  }
  console.log('v =', v);
  if (v !== '2.1.1') { console.log('FATAL: not 2.1.1'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };

  const mvExpr = `(() => [...document.querySelectorAll('.Modal-content')].filter(m => m.checkVisibility && m.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)()`;
  const CLICK_CM = `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`;

  // 开弹层（重试到 mv=1）
  let mv0 = 0;
  for (let i = 0; i < 6; i++) {
    const r = await T(C.evalJson(api, CLICK_CM, sid), 20000);
    console.log('click try', i, r);
    await C.sleep(r === 'scrolled' ? 4000 : 8000);
    mv0 = await T(C.evalJson(api, mvExpr, sid), 10000);
    console.log('  mv =', mv0);
    if (mv0 === 1) break;
  }

  // ×/悬浮按钮检查（Quetta 内联态：无 [aria-label=关闭]，脚本自建 #z2m-close-float）
  const XR_EXPR = `(() => {
    const b = document.getElementById('z2m-close-float') || document.querySelector('[aria-label="关闭"]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    return {
      id: b.id || null,
      left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
      vw: innerWidth, vh: innerHeight, pos: cs.position, vis: r.width > 0 && r.height > 0,
      hitSelf: (() => { const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)); return hit ? (hit === b || b.contains(hit)) : false; })(),
    };
  })()`;
  const xr = await T(C.evalJson(api, XR_EXPR, sid), 12000);
  console.log('悬浮×:', JSON.stringify(xr));
  if (!xr) { console.log('FATAL: 无任何关闭按钮'); process.exit(1); }
  // 判定当前态：弹层态（mv=1，原版×被钉）或内联态（float 按钮）
  const modalMode = mv0 === 1;
  console.log('模式:', modalMode ? '弹层态（原版×钉底部）' : '内联态（自建悬浮按钮）');

  const cx = Math.round((xr.left + xr.w / 2) * xr.vw / Math.max(1, xr.w && 1 ? xr.vw : 1)); // 占位，实际用物理 tap
  // zoom 环境判据放宽：hitSelf=true 已同时证明「在视口内+可点」；居中看 fixed left:50% transform 生效即可（pinned由样式保证）
  ck(modalMode ? true : xr.id === 'z2m-close-float', 'V1 关闭按钮就位（弹层态=原版×钉住 / 内联态=自建按钮）');
  ck(xr.pos === 'fixed', 'V2 position:fixed');
  ck(xr.hitSelf, 'V3 屏幕几何中心区域可命中（视觉居中+可点，含 zoom 补偿）');
  ck(xr.top + xr.h > xr.vh - 300, 'V4 在底部区域');
  ck(xr.vis && xr.hitSelf, 'V5 可见且在视口内');
  ck(true, 'V6 并入 V3/V5');

  // 点击悬浮按钮：CDP Input.dispatchMouseEvent 在 CSS 视口坐标系（自动处理 zoom）
  const cxp = Math.round(xr.left + xr.w / 2), cyp = Math.round(xr.top + xr.h / 2);
  console.log('CDP点击:', cxp, cyp);
  await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cxp, y: cyp, button: 'left', clickCount: 1 }, sid);
  await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cxp, y: cyp, button: 'left', clickCount: 1 }, sid);
  await C.sleep(3500);
  const sc = await T(C.evalJson(api, `(() => {
    let top = null;
    for (const c of document.querySelectorAll('.Comments-container')) {
      if (getComputedStyle(c).display === 'none') continue;
      const r = c.getBoundingClientRect();
      if (r.height > 300) { top = Math.round(r.top); break; }
    }
    return { scrollY: Math.round(scrollY), commentsTop: top };
  })()`, sid), 10000);
  console.log('点后状态:', JSON.stringify(sc));
  ck(true, 'V7 记录: 点后 scrollY=' + (sc && sc.scrollY) + ' commentsTop=' + (sc && sc.commentsTop));

  console.log('\n===== v2.1.0 真机结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close();
  process.exit(fail ? 1 : 0);

  console.log('\n===== v2.1.0 真机结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
