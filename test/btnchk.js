// btnchk.js — 量化「发想法」按钮位置
'use strict';
const C = require('./cdp-local');
(async () => {
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const z = ts.filter(x => x.type === 'page').find(x => (x.url || '').startsWith('https://www.zhihu.com') && !(x.url || '').includes('/question') && x.title && !x.title.startsWith('www'));
  if (!z) { console.log('no home tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(400);
  const expr = `(() => {
    const area = document.querySelector('.WriteArea');
    if (!area) return null;
    const norm = t => (t || '').replace(/[\s\u200b\u200c\u200d\ufeff]+/g, ' ').trim();
    const btnExact = [...area.querySelectorAll('button')].find(b => norm(b.innerText) === '发想法');
    const btn = [...area.querySelectorAll('button')].find(b => (b.innerText || '').includes('发想法'));
    const br = btn ? btn.getBoundingClientRect() : null;
    const shell = btn ? btn.parentElement : null;
    if (!btn) return { noBtn: true };
    // 手动模拟 fitIdeaButton 的 DOM 移动（诊断它单独执行是否成功）
    const shellD = btn.parentElement;
    const holderD = shellD ? shellD.parentElement : null;
    let moveOK = false;
    if (shellD && holderD) {
      shellD.style.setProperty('display', 'block', 'important');
      shellD.style.setProperty('height', '36px', 'important');
      shellD.style.setProperty('text-align', 'right', 'important');
      btn.style.setProperty('display', 'inline-block', 'important');
      btn.style.setProperty('width', 'auto', 'important');
      btn.style.setProperty('margin-left', '0', 'important');
      btn.style.setProperty('padding-left', '12px', 'important');
      btn.style.setProperty('padding-right', '12px', 'important');
      if (holderD.nextElementSibling !== shellD) holderD.insertAdjacentElement('afterend', shellD);
      moveOK = holderD.nextElementSibling === shellD;
      requestAnimationFrame(() => {});
    }
    return {
      moveOK,
      exactText: btnExact ? JSON.stringify(btnExact.innerText) : null,
      btn: br ? [Math.round(br.left), Math.round(br.right), Math.round(br.width)] : null,
      vw: innerWidth, cut: br ? br.right > innerWidth + 2 : null,
      shellDisplay: shell ? getComputedStyle(shell).display : null,
      shellParent: shell ? shell.parentElement.className.slice(0, 20) : null,
    };
  })()`;
  const r = await Promise.race([C.evalJson(api, expr, sid), new Promise((_, j) => setTimeout(() => j(new Error('t')), 9000))]);
  console.log(JSON.stringify(r));
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
