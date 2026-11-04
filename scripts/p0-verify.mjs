// Execute one explicitly authorised verification wave, with real child exit codes.
// Audits use their real project modules but write relative outputs only in scratch.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { output: { type: 'string' } } });
if (!values.output || !path.isAbsolute(values.output)) throw new Error('必须指定本会话scratch内的绝对输出目录');
const output = path.resolve(values.output);
const scratchPrefix = path.resolve('C:/Users/Bao/AppData/Local/Temp/pi/01a17c48-8f91-71ab-93d6-482e531daac9');
if (!output.toLowerCase().startsWith(scratchPrefix.toLowerCase() + path.sep)) throw new Error('输出目录不在已授权会话scratch中');
if (fs.existsSync(output)) throw new Error('本轮输出已存在；不能隐式重跑或覆盖历史');
fs.mkdirSync(output, { recursive: true });
const recordPath = path.join(root, '.pi/orca/r11/p0-verification.json');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const auditCommands = Object.entries(pkg.scripts).filter(([name]) => name.startsWith('audit:')).map(([name, script]) => {
  if (!/^node scripts\/audit-[a-z-]+\.mjs$/.test(script)) throw new Error('审计入口不在已检查的Node脚本白名单：' + name);
  return { name, file: path.resolve(root, script.slice(5)) };
});
const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const protectedFiles = ['src/ember/app.js', 'src/ember/rpg-bridge.js', 'src/ember/services-ui.js', 'src/ember/persistence.js', 'src/mud-engine.js', 'package.json'];
const record = {
  version: 1, wave: 'r11', scope: '恢复后的P0回归、非清理构建与规则审计；不等于P0完成',
  startedAt: new Date().toISOString(), node: process.version, output,
  sourceHashes: Object.fromEntries(protectedFiles.map(file => [file, sha(path.join(root, file))])),
  tests: { status: 'not-started' }, build: { status: 'not-started' },
  audit: { status: 'not-started', commands: [] }, browser: { status: 'not-started' },
};
function save() {
  record.updatedAt = new Date().toISOString();
  fs.writeFileSync(recordPath, JSON.stringify(record, null, 2) + '\n');
}
function execute(name, args, cwd) {
  return new Promise(resolve => {
    const log = path.join(output, name.replace(/[^a-z\d-]/gi, '-') + '.log');
    const sink = fs.createWriteStream(log, { flags: 'wx' });
    const result = { status: 'running', startedAt: new Date().toISOString(), command: [process.execPath, ...args], cwd, log, exit: null };
    let settled = false;
    const finish = (code, signal, error) => {
      if (settled) return; settled = true;
      sink.end(() => {
        result.finishedAt = new Date().toISOString(); result.exit = code;
        result.signal = signal || null;
        result.status = code === 0 && !error ? 'passed' : 'failed';
        if (error) result.error = error.code || '启动失败';
        result.logSha256 = sha(log);
        console.log(JSON.stringify({ name, status: result.status, exit: code, log }));
        resolve(result);
      });
    };
    let child;
    try {
      child = spawn(process.execPath, args, { cwd, windowsHide: true, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.pipe(sink, { end: false }); child.stderr.pipe(sink, { end: false });
      child.once('error', error => finish(null, null, error));
      child.once('close', (code, signal) => finish(code, signal));
    } catch (error) { finish(null, null, error); }
  });
}
save();
record.tests = { status: 'running', startedAt: new Date().toISOString() }; save();
record.tests = await execute('tests', ['--test', 'tests/*.test.js'], root); save();
record.build = { status: 'running', startedAt: new Date().toISOString() }; save();
const buildCode = "import {build} from 'vite'; import config from './vite.config.js'; await build({...config,configFile:false,build:{...config.build,emptyOutDir:false}});";
record.build = await execute('build-non-clean', ['--input-type=module', '--eval', buildCode], root); save();
record.audit = { status: 'running', startedAt: new Date().toISOString(), commands: [] }; save();
for (const entry of auditCommands) {
  const cwd = path.join(output, entry.name.replace(':', '-'));
  fs.mkdirSync(cwd);
  const result = await execute(entry.name, [entry.file], cwd);
  record.audit.commands.push({ name: entry.name, ...result }); save();
}
record.audit.finishedAt = new Date().toISOString();
record.audit.status = record.audit.commands.every(command => command.status === 'passed') ? 'passed' : 'failed';
record.sourceChanged = protectedFiles.filter(file => sha(path.join(root, file)) !== record.sourceHashes[file]);
record.finishedAt = new Date().toISOString(); save();
fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
if (record.tests.status !== 'passed' || record.build.status !== 'passed' || record.audit.status !== 'passed' || record.sourceChanged.length) process.exitCode = 1;
