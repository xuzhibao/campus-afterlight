const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const origin = 'http://127.0.0.1:17846/';
const files = new Set(fs.readFileSync(path.join(__dirname, 'game-files.sha256'), 'utf8').trim().split('\n').map(line => '/' + line.slice(68)));
const mime = {html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',glb:'model/gltf-binary',gz:'application/gzip',txt:'text/plain; charset=utf-8',sha256:'text/plain; charset=utf-8',md:'text/plain; charset=utf-8'};
http.createServer((req, res) => {
  let key = new URL(req.url, origin).pathname;
  if (key === '/') key = '/index.html';
  if (!files.has(key)) { res.writeHead(404).end(); return; }
  const file = path.join(__dirname, 'game', key.slice(1));
  res.writeHead(200, {'Cache-Control': 'no-store', 'Content-Type': mime[key.split('.').pop()], 'Content-Length': fs.statSync(file).size});
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file).pipe(res);
}).listen(17846, '127.0.0.1', () => {
  console.log(`Ember Campus | __REVISION__\n${origin}\nClose this window to stop the game server.`);
  if (process.platform === 'win32') spawn('rundll32.exe', ['url.dll,FileProtocolHandler', origin], {detached:true,stdio:'ignore'}).unref();
});
