// xshot.js — 截图×按钮区域看实际渲染
'use strict';
const C = require('./cdp-local');
const fs = require('fs');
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
  // 进线程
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

  // 全屏截图
  const shot = await api.send('Page.captureScreenshot', { format: 'png' }, sid);
  fs.writeFileSync('D:/AiSpaces/Work/2026-11-23-17-23-39/_tmp-shots/x-now.png', Buffer.from(shot.data, 'base64'));
  console.log('saved x-now.png');

  // ×按钮内 svg 的实际渲染属性（可能有多层 svg/path 覆盖）
  const detail = await T(C.evalJson(api, `(() => {
    const x = document.querySelector('button[aria-label="关闭"]');
    if (!x) return null;
    const svgs = [...x.querySelectorAll('svg')].map(s => {
      const cs = getComputedStyle(s);
      const paths = [...s.querySelectorAll('path, use')].map(p => {
        const pcs = getComputedStyle(p);
        return { fill: pcs.fill, stroke: pcs.stroke, d: (p.getAttribute('d') || '').slice(0, 20) };
      });
      return { cls: s.getAttribute('class'), color: cs.color, fill: cs.fill, stroke: cs.stroke, paths };
    });
    return { btnColor: getComputedStyle(x).color, svgs };
  })()`, sid), 10000);
  console.log(JSON.stringify(detail, null, 1));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
