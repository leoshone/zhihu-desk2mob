// home-shot.js — 打开知乎首页截原版想法框区域
'use strict';
const { execSync } = require('child_process');
const C = require('./cdp-local');
const fs = require('fs');
const ADB = 'adb';
const run = c => { try { execSync(c, { timeout: 12000, stdio: 'ignore' }); } catch (e) {} };
const T = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('timeout')), ms))]);
(async () => {
  run(`${ADB} start-server`);
  run(`${ADB} -s dbcf6861 forward tcp:9222 localabstract:chrome_devtools_remote`);
  const api = await C.browserApi();
  await C.sleep(1500);
  const ts = await C.getTargets(api);
  const home = ts.filter(x => x.type === 'page').find(x => (x.url || '') === 'https://www.zhihu.com/' || (x.url || '') === 'https://www.zhihu.com');
  if (!home) {
    await api.send('Target.createTarget', { url: 'https://www.zhihu.com/' });
    await C.sleep(15000);
  }
  const ts2 = await C.getTargets(api);
  const z = ts2.filter(x => x.type === 'page').find(x => (x.url || '').startsWith('https://www.zhihu.com') && !(x.url || '').includes('/question') && !(x.url || '').includes('/p/') && x.title && !x.title.startsWith('www'));
  if (!z) { console.log('FATAL: no home tab'); process.exit(1); }
  const sid = await C.attach(api, z.targetId);
  await api.send('Page.bringToFront', {}, sid);
  await C.sleep(500);
  await api.send('Page.reload', {}, sid);
  await C.sleep(16000);
  const v = await T(C.evalJson(api, 'window.__z2mVersion||null', sid), 9000);
  console.log('v =', v);
  // 滚回顶部
  await T(C.evalJson(api, 'window.scrollTo(0,0); 1', sid), 8000);
  await C.sleep(2000);
  const shot = await api.send('Page.captureScreenshot', { format: 'png' }, sid);
  fs.writeFileSync('D:/AiSpaces/Work/2026-11-23-17-23-39/_tmp-shots/home-original.png', Buffer.from(shot.data, 'base64'));
  console.log('saved home-original.png');
  api.close(); process.exit(0);
})().catch(e => { console.error('ERR', e.message.slice(0, 60)); process.exit(1); });
