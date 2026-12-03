// v228-check.js — v2.2.8 验收：‹回复平移中间、线程态隐藏×、点‹回复返回后×恢复
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const fs = require('fs');
const ADB = 'adb';
const run = c => { try { execSync(c, { timeout: 12000, stdio: 'ignore' }); } catch (e) {} };
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
const ST = `(() => {
  const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
  const svg = document.querySelector('svg[class*="ZDI"][class*="ArrowLeft"]') || document.querySelector('svg[class*="ArrowLeft"]');
  const back = svg ? svg.parentElement.parentElement : null;
  const x = document.querySelector('button[aria-label="关闭"]');
  const g = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), cx: Math.round(r.left + r.width / 2), vis: r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' }; };
  return {
    v: window.__z2mVersion || null,
    back: g(back), backText: back ? clean(back.textContent).slice(0, 8) : null,
    x: g(x), xDisplay: x ? getComputedStyle(x).display : null,
    vw: innerWidth, vh: innerHeight,
  };
})()`;
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').includes('zhihu.com/question') && x.title && !x.title.startsWith('www.zhihu.com'));
  if (!z) { console.log('no zhihu tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await api.send('Page.reload', {}, sid);
  await C.sleep(15000);
  const v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 9000);
  console.log('v =', v);
  if (v !== '2.2.8') { console.log('FATAL: not 2.2.8 (got ' + v + ')'); process.exit(1); }

  let pass = 0, fail = 0;
  const ck = (c, l) => { console.log((c ? '  PASS ' : '  FAIL ') + l); c ? pass++ : fail++; };

  // 进评论 → 进线程
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  await C.sleep(8000);
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, sid), 20000);
  await C.sleep(6000);

  const s1 = await T(C.evalJson(api, ST, sid), 12000);
  console.log('线程态:', JSON.stringify(s1));
  ck(s1.back && s1.back.vis && s1.backText && s1.backText.includes('评论回复'), 'T1 ‹回复按钮在（线程态）');
  ck(s1.back && Math.abs(s1.back.cx - s1.vw / 2) <= 30, 'T2 ‹回复水平居中（cx=' + (s1.back && s1.back.cx) + ' vs 中线 ' + s1.vw / 2 + '）');
  ck(s1.xDisplay === 'none', 'T3 线程态 × 已隐藏');

  // CDP 点击居中的‹回复 → 返回列表
  const cx = s1.back.cx, cy = s1.back.t + Math.round(s1.back.h / 2);
  await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 }, sid);
  await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 }, sid);
  await C.sleep(3500);
  const s2 = await T(C.evalJson(api, ST, sid), 12000);
  console.log('点‹回复后:', JSON.stringify({ back: s2.back, arrowGone: !s2.back || !s2.back.vis }));
  ck(!s2.back || !s2.back.vis, 'T4 点‹回复收起线程（功能正常）');

  // 再进线程（重进确认样式持久）
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const bs = [...document.querySelectorAll('button')].filter(x => /^\\d+\\s*条评论$/.test(clean(x.textContent)) && x.getBoundingClientRect().width > 0);
    if (!bs.length) return 'nf';
    bs[0].click(); return 'ok';
  })()`, sid), 20000);
  await C.sleep(8000);
  await T(C.evalJson(api, `(() => {
    const clean = s => (s || '').replace(/[\\u200b]/g, '').trim();
    const b = [...document.querySelectorAll('button')].find(x => clean(x.textContent).startsWith('查看全部') && x.getBoundingClientRect().width > 0);
    if (b) { b.click(); return 'ok'; }
    return 'nf';
  })()`, sid), 20000);
  await C.sleep(6000);
  const s3 = await T(C.evalJson(api, ST, sid), 12000);
  console.log('重进线程:', JSON.stringify({ back: s3.back, xDisplay: s3.xDisplay }));
  ck(s3.back && s3.back.vis && Math.abs(s3.back.cx - s3.vw / 2) <= 30 && s3.xDisplay === 'none', 'T5 重进后居中+隐藏×持久');

  const shot = await api.send('Page.captureScreenshot', { format: 'png' }, sid);
  fs.writeFileSync('D:/AiSpaces/Work/2026-11-23-17-23-39/_tmp-shots/v228-thread.png', Buffer.from(shot.data, 'base64'));
  console.log('saved v228-thread.png');

  console.log('\n===== v2.2.8 结果: ' + pass + ' pass / ' + fail + ' fail =====');
  api.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERR', e.message.slice(0, 80)); process.exit(1); });
