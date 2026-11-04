import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createCollector } from './progress-data.mjs';

const STATIC = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/dashboard.js', ['dashboard.js', 'text/javascript; charset=utf-8']],
  ['/dashboard.css', ['dashboard.css', 'text/css; charset=utf-8']],
]);

export function createDashboardServer({ collect, root, cacheMs = 4000, clock = Date.now } = {}) {
  if (typeof collect !== 'function' || !root) throw new TypeError('必须指定只读采集器与项目目录');
  let pending = null, cached = null, cachedAt = null, lastGood = null;
  const snapshot = () => {
    if (pending) return pending;
    if (cached && cachedAt !== null && clock() - cachedAt < cacheMs) return Promise.resolve(cached);
    pending = Promise.resolve().then(collect).then(data => {
      if (!data || typeof data !== 'object' || data.schemaVersion !== 1) throw new Error('无效状态快照');
      lastGood = data;
      return { status: 200, data };
    }).catch(() => {
      const source = { id: 'collector', name: '仪表盘状态采集', ok: false, lastSuccessAt: lastGood?.generatedAt || null, error: '采集失败，未推断任务完成' };
      const data = lastGood ? { ...lastGood, sources: [...(lastGood.sources || []).filter(item => item.id !== 'collector'), source] } : {
        schemaVersion: 1, generatedAt: null, refreshIntervalMs: 4000, project: null,
        sources: [source], sessions: [], tests: [], history: [], milestones: [],
        taskSummary: { total: null, delivered: null, failed: null, active: null, waiting: null, unknown: null },
        alerts: [{ level: 'error', title: '暂时无法读取真实状态', detail: '尚无可用快照，请稍后刷新；没有把缺失数据当成完成。' }],
      };
      return { status: lastGood ? 200 : 503, data };
    }).then(result => {
      cached = result;
      cachedAt = clock();
      return result;
    }).finally(() => { pending = null; });
    return pending;
  };
  return http.createServer(async (request, response) => {
    const headers = {
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    };
    const send = (status, body, type = 'application/json; charset=utf-8', extra = {}) => {
      response.writeHead(status, { ...headers, 'Content-Type': type, ...extra });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    const error = (status, message, extra) => send(status, JSON.stringify({ error: message }), undefined, extra);
    const port = request.socket.localPort;
    const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
    if (!hosts.has(request.headers.host)) return error(403, '只允许本机同源访问');
    if (request.headers.origin !== undefined) {
      let origin;
      try { origin = new URL(request.headers.origin); } catch { return error(403, '来源不受允许'); }
      if (origin.protocol !== 'http:' || !hosts.has(origin.host) || origin.pathname !== '/') return error(403, '来源不受允许');
    }
    if (!['GET', 'HEAD'].includes(request.method)) return error(405, '仪表盘只读，不支持此操作', { Allow: 'GET, HEAD' });
    let pathname;
    try {
      if (!request.url?.startsWith('/') || request.url.startsWith('//')) return error(400, '请求路径无效');
      pathname = decodeURIComponent(request.url.split('?')[0]);
    } catch { return error(400, '请求路径无效'); }
    if (/[\\\x00-\x1f]/.test(pathname) || pathname.split('/').includes('..') || pathname.includes('%')) return error(400, '请求路径无效');
    try {
      if (pathname === '/api/health') return send(200, JSON.stringify({ ok: true, readOnly: true, message: '中文进度仪表盘运行中' }));
      if (pathname === '/api/progress') {
        const result = await snapshot();
        return send(result.status, JSON.stringify(result.data));
      }
      const target = STATIC.get(pathname);
      if (!target) return error(404, '页面不存在');
      const bytes = await readFile(path.join(root, 'src/progress-dashboard', target[0]));
      return send(200, bytes, target[1]);
    } catch { return error(503, '页面暂时不可用，请稍后重试'); }
  });
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const config = JSON.parse(await readFile(path.join(root, '.pi/orca/r10/dashboard-config.json'), 'utf8'));
  // The port may be overridden per run; otherwise the checked-in config decides it.
  const { values } = parseArgs({ options: { port: { type: 'string' } } });
  const port = Number(values.port ?? config.port ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('端口必须是1至65535的整数');
  const collect = createCollector({ root, cliPath: config.cliPath, runId: config.runId, sourceWave: config.sourceWave });
  const server = createDashboardServer({ collect, root });
  server.on('error', error => { console.error(`仪表盘未启动：${error.code || '未知错误'}`); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log(`全中文进度仪表盘：http://127.0.0.1:${port}\n只读实时采集，每4秒刷新；不读取角色存档，不控制会话。`));
}
