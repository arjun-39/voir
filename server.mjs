import { createServer, request as httpRequest } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
const backendPort = Number(process.env.BACKEND_PORT || 8000);
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

const server = createServer((incoming, response) => {
  const pathname = decodeURIComponent(new URL(incoming.url || '/', `http://${incoming.headers.host || 'localhost'}`).pathname);
  if (pathname.startsWith('/api/')) {
    if (!['GET', 'POST', 'OPTIONS'].includes(incoming.method || 'GET')) {
      response.writeHead(405, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ detail: 'Method not allowed.' }));
      return;
    }
    const proxy = httpRequest({ hostname: '127.0.0.1', port: backendPort, path: `${pathname}${new URL(incoming.url || '/', `http://${incoming.headers.host || 'localhost'}`).search}`, method: incoming.method, headers: { ...incoming.headers, host: `127.0.0.1:${backendPort}` }, timeout: 100000 }, (upstream) => {
      response.writeHead(upstream.statusCode || 502, upstream.headers);
      upstream.pipe(response);
    });
    proxy.on('timeout', () => { proxy.destroy(new Error('Gemini request timed out.')); });
    proxy.on('error', () => {
      if (response.headersSent) return response.destroy();
      response.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': 'http://localhost:4173' });
      response.end(JSON.stringify({ detail: 'Gemini backend is not running. Start it from the backend setup in README.md.' }));
    });
    incoming.pipe(proxy);
    return;
  }

  let targetPath = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!targetPath.startsWith(resolve(root) + sep) && targetPath !== resolve(root, 'index.html')) {
    response.writeHead(403); response.end('Forbidden'); return;
  }
  if (!existsSync(targetPath) || statSync(targetPath).isDirectory()) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); response.end('Not found'); return;
  }
  response.writeHead(200, { 'content-type': contentTypes[extname(targetPath)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
  createReadStream(targetPath).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`FORM Studio is running at http://127.0.0.1:${port}`);
  console.log(`Gemini backend proxy: http://127.0.0.1:${backendPort}/api`);
});
