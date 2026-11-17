// Real Chromium acceptance in a new scratch profile; never opens a user's profile.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { output: { type: 'string' }, game: { type: 'string', default: 'http://127.0.0.1:5187/' }, dashboard: { type: 'string', default: 'http://127.0.0.1:8787/' } } });
const prefix = path.resolve('C:/Users/Bao/AppData/Local/Temp/pi/01a17c48-8f91-71ab-93d6-482e531daac9');
if (!values.output || !path.isAbsolute(values.output)) throw new Error('必须指定本会话scratch内的绝对输出目录');
const output = path.resolve(values.output);
if (!output.toLowerCase().startsWith(prefix.toLowerCase() + path.sep) || fs.existsSync(output)) throw new Error('输出不在已授权scratch中，或本轮已存在');
for (const value of [values.game, values.dashboard]) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password) throw new Error('验收仅访问显式本机HTTP地址');
}
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
if (!fs.existsSync(chrome)) throw new Error('已核实的Chrome路径不存在；不自动切换浏览器');
const verificationPath = path.join(root, '.pi/orca/r11/p0-verification.json');
if (!JSON.parse(fs.readFileSync(verificationPath, 'utf8')).finishedAt) throw new Error('先完成本轮Node回归、构建与审计，再启动独立浏览器阶段');
fs.mkdirSync(output, { recursive: true });
const profile = path.join(output, 'isolated-chrome-profile');
fs.mkdirSync(profile);
const reportPath = path.join(root, '.pi/orca/r11/p0-browser.json');
const report = { version: 1, scope: '首轮浏览器冒烟：仪表盘、校园载入、菜单、容器转移和刷新；不是完整P0验收', status: 'running', startedAt: new Date().toISOString(), output, profile, isolated: true, userProfilesAccessed: false, game: values.game, dashboard: values.dashboard, cases: [], exceptions: [], screenshots: [], gaps: ['NPC服务抵达与最终提交复验未全覆盖', '野外、剧情及副本完整战斗和结算未全覆盖', '八小时离线、并发页面及完整导入往返未全覆盖'] };
const save = () => {
  report.updatedAt = new Date().toISOString();
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  const verification = JSON.parse(fs.readFileSync(verificationPath, 'utf8'));
  verification.updatedAt = report.updatedAt;
  verification.browser = { status: report.status, scope: report.scope, startedAt: report.startedAt, finishedAt: report.finishedAt || null, updatedAt: report.updatedAt, report: reportPath, cases: report.cases.map(item => ({ name: item.name, status: item.status, error: item.error })), gaps: report.gaps };
  fs.writeFileSync(verificationPath, JSON.stringify(verification, null, 2) + '\n');
};
save();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let chromeLog = '', socket, session, nextId = 0;
const pending = new Map();
const browser = spawn(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--metrics-recording-only', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1440,1000', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
browser.stderr.on('data', bytes => { chromeLog += bytes.toString(); });
const ready = new Promise((resolve, reject) => {
  const deadline = setTimeout(() => { clearInterval(poll); reject(new Error('Chrome调试入口未就绪')); }, 20000);
  const poll = setInterval(() => {
    const match = chromeLog.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:[^\s]+)/);
    if (match) { clearTimeout(deadline); clearInterval(poll); resolve(match[1]); }
  }, 100);
  browser.once('error', error => { clearTimeout(deadline); clearInterval(poll); reject(error); });
  browser.once('exit', code => { clearTimeout(deadline); clearInterval(poll); reject(new Error('Chrome提前退出：' + code)); });
});
function call(method, params = {}, targetSession = session) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('浏览器命令超时：' + method)); }, 20000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params, ...(targetSession ? { sessionId: targetSession } : {}) }));
  });
}
async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result?.value;
}
async function waitFor(expression, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await evaluate(expression)) return;
    await delay(200);
  }
  throw new Error('页面条件未达成：' + expression);
}
async function navigate(url) {
  await call('Page.navigate', { url });
  await waitFor('document.readyState === "complete"', 60000);
}
async function click(selector, count = 1) {
  const point = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if (!point) throw new Error('找不到交互元素：' + selector);
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: count });
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: count });
}
async function key(code, keyValue) {
  const value = keyValue || code.replace(/^Key/, '').toLowerCase();
  const windowsVirtualKeyCode = code === 'Escape' ? 27 : value.toUpperCase().charCodeAt(0);
  await call('Input.dispatchKeyEvent', { type: 'keyDown', code, key: value, windowsVirtualKeyCode });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', code, key: value, windowsVirtualKeyCode });
}
async function screenshot(name) {
  const result = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(output, name + '.png');
  fs.writeFileSync(file, Buffer.from(result.data, 'base64'), { flag: 'wx' });
  report.screenshots.push(file); save();
  return file;
}
async function check(name, action) {
  const item = { name, status: 'running', startedAt: new Date().toISOString() }; report.cases.push(item); save();
  try { item.details = await action(); item.status = 'passed'; }
  catch (error) { item.status = 'failed'; item.error = error.message; }
  item.finishedAt = new Date().toISOString(); save();
  console.log(JSON.stringify({ name, status: item.status, error: item.error }));
  return item.status === 'passed';
}
const assert = (condition, message) => { if (!condition) throw new Error(message); };
try {
  socket = new WebSocket(await ready);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  socket.addEventListener('message', event => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) {
      const task = pending.get(data.id); pending.delete(data.id); clearTimeout(task.timer);
      if (data.error) task.reject(new Error(data.error.message)); else task.resolve(data.result);
    }
    if (data.method === 'Runtime.exceptionThrown') { report.exceptions.push({ at: new Date().toISOString(), text: data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text }); save(); }
  });
  const context = await call('Target.createBrowserContext', {}, null);
  const target = await call('Target.createTarget', { url: 'about:blank', browserContextId: context.browserContextId }, null);
  const attached = await call('Target.attachToTarget', { targetId: target.targetId, flatten: true }, null); session = attached.sessionId;
  await call('Runtime.enable'); await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await call('Page.addScriptToEvaluateOnNewDocument', { source: "try{window.__acceptInitialStorageKeys=Object.keys(localStorage)}catch{window.__acceptInitialStorageKeys=null}" });

  const dashboardReady = await check('中文仪表盘真实加载与只读数据', async () => {
    await navigate(values.dashboard);
    await waitFor('document.querySelectorAll("#overview-cards .card").length>0 && document.querySelector("#project-subtitle").textContent.includes("数据时间")');
    const details = await evaluate('({title:document.title,lang:document.documentElement.lang,header:document.querySelector("#project-subtitle").textContent,cards:document.querySelectorAll("#overview-cards .card").length,initialStorage:window.__acceptInitialStorageKeys})');
    assert(details.lang === 'zh-CN', '页面语言不是中文');
    assert(Array.isArray(details.initialStorage) && details.initialStorage.length === 0, '新上下文初始存储不是空白');
    await screenshot('dashboard-1440'); return details;
  });
  if (dashboardReady) {
    await check('仪表盘真实轮询、搜索与历史切换', async () => {
      const before = await evaluate('document.querySelector("#project-subtitle").textContent');
      await waitFor('document.querySelector("#project-subtitle").textContent !== ' + JSON.stringify(before), 18000);
      await click('#search'); await call('Input.insertText', { text: '不存在的任务筛选-验收' });
      await waitFor('document.querySelector("#sessions-body").textContent.includes("没有") || document.querySelector("#sessions-body").textContent.includes("无匹配") || document.querySelector("#sessions-body").textContent.includes("暂无")');
      await evaluate('document.querySelector("#search").value="";document.querySelector("#search").dispatchEvent(new Event("input",{bubbles:true}))');
      await click('#view-history'); await waitFor('document.querySelector("#view-history").getAttribute("aria-selected")==="true"');
      await click('#view-current'); await click('#refresh');
      return { pollChanged: true, searchEmptyState: true, historySwitch: true, manualRefreshClicked: true };
    });
    await check('仪表盘窄屏无横向溢出', async () => {
      await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await delay(300);
      const detail = await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth})');
      await screenshot('dashboard-390'); assert(detail.scroll <= detail.width + 1, '窄屏有横向溢出'); return detail;
    });
  }

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const gameReady = await check('新校园完整模型与真实RPG初始化', async () => {
    await navigate(values.game);
    await waitFor('window.EMBER && window.EMBER.ready', 90000);
    const detail = await evaluate('({title:document.title,renderer:document.querySelector("#engine").textContent,triangles:EMBER.model.triangles,level:EMBER.rpg.game.state.level,initialStorage:window.__acceptInitialStorageKeys,zone:EMBER.field.zone,source:EMBER.source})');
    assert(Array.isArray(detail.initialStorage) && detail.initialStorage.length === 0, '游戏初始存储不是新上下文');
    assert(detail.triangles > 1000, '校园几何模型未正确载入');
    assert(detail.level >= 1 && detail.zone === 'campus', '真实角色或校园区域未初始化');
    await screenshot('campus-1440'); return detail;
  });
  if (gameReady) {
    await check('双容器界面与真实转移守恒', async () => {
      await key('KeyI');
      await waitFor('!EMBER.ui.windows.bag.classList.contains("hidden") && !EMBER.ui.windows.nearby.classList.contains("hidden")');
      const before = await evaluate(`(()=>{const e=EMBER,c=e.state.containers.find(c=>c.id===e.ui.container),i=c.items.find(i=>['water','food','bandage','scrap'].includes(i.type)&&!i.equipped);if(!i)return null;const n=a=>a.filter(v=>v.type===i.type).reduce((n,v)=>n+v.qty,0);return {id:i.id,type:i.type,bag:n(e.state.bag),source:n(c.items),total:n(e.state.bag)+e.state.containers.reduce((n0,c)=>n0+n(c.items),0),gear:e.rpg.game.state.gearBag.map(i=>i.uid).sort()}})()`);
      assert(before, '容器中无可转移的隔离样本');
      await click('[data-win="nearby"] .itemrow[data-id="' + before.id + '"]', 2);
      await waitFor('!EMBER.ui.queue.current && EMBER.ui.queue.jobs.length===0', 20000);
      const after = await evaluate(`(()=>{const e=EMBER,t=${JSON.stringify(before.type)},n=a=>a.filter(v=>v.type===t).reduce((n,v)=>n+v.qty,0),c=e.state.containers.find(c=>c.id===e.ui.container);return {bag:n(e.state.bag),source:n(c.items),total:n(e.state.bag)+e.state.containers.reduce((n0,c)=>n0+n(c.items),0),gear:e.rpg.game.state.gearBag.map(i=>i.uid).sort(),toast:document.querySelector('#toast').textContent}})()`);
      assert(after.bag > before.bag && after.source < before.source, '原生双击未提交真实转移：' + after.toast);
      assert(after.total === before.total, '转移后物品不守恒');
      assert(JSON.stringify(after.gear) === JSON.stringify(before.gear), '普通物品转移改变装备UID');
      return { type: before.type, before, after };
    });
    await check('人物四页与RPG健康数据一致', async () => {
      await key('KeyI'); await key('KeyC');
      await waitFor('!EMBER.ui.windows.character.classList.contains("hidden")');
      for (const tab of ['health', 'equipment', 'attributes', 'skills']) { await click('[data-win="character"] [data-tab="' + tab + '"]'); await waitFor('EMBER.ui.charTab===' + JSON.stringify(tab)); }
      const detail = await evaluate('({tab:EMBER.ui.charTab,text:EMBER.ui.windows.character.textContent,hp:EMBER.rpg.game.state.hp,hud:document.querySelector("#hptext").textContent})');
      assert(detail.text.includes('技能'), '人物真实技能页缺失');
      assert(detail.hud.includes(String(Math.ceil(detail.hp))), 'HUD健康值与RPG账本不一致');
      await key('KeyC'); return detail;
    });
    await check('目标建议与六个校园事务标签', async () => {
      await key('KeyT'); await waitFor('!EMBER.ui.windows.services.classList.contains("hidden")');
      const observed = [];
      for (const tab of ['goals', 'activities', 'workshop', 'trade', 'community', 'records']) {
        await click('[data-win="services"] [data-rpg-tab="' + tab + '"]'); await waitFor('EMBER.services.tab===' + JSON.stringify(tab));
        observed.push(await evaluate('({tab:EMBER.services.tab,rows:EMBER.services.element.querySelectorAll(".statrow").length,text:EMBER.services.element.textContent.slice(0,800)})'));
      }
      await click('[data-win="services"] [data-rpg-tab="goals"]');
      assert(await evaluate('EMBER.services.element.textContent.includes("校园修复条件")'), 'F11修复条件未显示');
      await screenshot('campus-services'); await key('KeyT'); return observed;
    });
    await check('排程、远征和设置窗口可真实打开', async () => {
      const windows = [['KeyY', 'schedule'], ['KeyV', 'expedition'], ['KeyO', 'settings']]; const observed = [];
      for (const [code, name] of windows) {
        await key(code); await waitFor('!EMBER.ui.windows[' + JSON.stringify(name) + '].classList.contains("hidden")');
        observed.push(await evaluate('({name:' + JSON.stringify(name) + ',text:EMBER.ui.windows[' + JSON.stringify(name) + '].textContent.slice(0,600)})')); await key(code);
      }
      return observed;
    });
    await check('新校园存档刷新往返与原存档隔离', async () => {
      await waitFor('localStorage.getItem("ember-campus-project-v1")!==null');
      const before = await evaluate('({gear:EMBER.rpg.game.state.gearBag.map(i=>i.uid).sort(),inventory:{...EMBER.rpg.game.state.inventory},level:EMBER.rpg.game.state.level,legacy:localStorage.getItem("afterlight-rpg-v1"),keys:Object.keys(localStorage)})');
      const previousOrigin = await evaluate('performance.timeOrigin');
      await call('Page.reload'); await waitFor('performance.timeOrigin!==' + previousOrigin, 30000); await waitFor('window.EMBER && window.EMBER.ready', 90000);
      const after = await evaluate('({gear:EMBER.rpg.game.state.gearBag.map(i=>i.uid).sort(),inventory:{...EMBER.rpg.game.state.inventory},level:EMBER.rpg.game.state.level,legacy:localStorage.getItem("afterlight-rpg-v1"),keys:Object.keys(localStorage)})');
      assert(JSON.stringify(before.gear) === JSON.stringify(after.gear), '刷新改变装备UID');
      assert(JSON.stringify(before.inventory) === JSON.stringify(after.inventory), '闲置刷新改变物品账本');
      assert(before.level === after.level && before.legacy === null && after.legacy === null, '原角色存档隔离或等级往返失败');
      return { before, after };
    });
  }
  await check('页面无未捕获脚本异常', async () => { assert(report.exceptions.length === 0, '发现未捕获异常'); return { exceptions: report.exceptions }; });
} catch (error) { report.error = error.stack; }
finally {
  report.status = !report.error && report.cases.length > 0 && report.cases.every(item => item.status === 'passed') ? 'passed' : 'failed';
  report.finishedAt = new Date().toISOString(); save();
  fs.writeFileSync(path.join(output, 'chrome.log'), chromeLog, { flag: 'wx' });
  fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  if (socket?.readyState === WebSocket.OPEN) { try { await call('Browser.close', {}, null); } catch {} socket.close(); }
  else if (browser.exitCode === null) browser.kill();
  if (report.status !== 'passed') process.exitCode = 1;
  console.log(JSON.stringify({ status: report.status, cases: report.cases.map(item => ({ name: item.name, status: item.status })), report: reportPath, error: report.error }));
}
