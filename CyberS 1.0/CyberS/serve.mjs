import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.CYBERSHIELD_PORT || 8080);
const prefix = process.env.CYBERSHIELD_BASE || '/';
if (!/^\/(?:[\w.-]+\/)*$/.test(prefix)) throw new Error('CYBERSHIELD_BASE must start and end with a slash.');
const mime = { html:'text/html; charset=utf-8', css:'text/css; charset=utf-8', js:'text/javascript; charset=utf-8', mjs:'text/javascript; charset=utf-8', svg:'image/svg+xml' };
const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405).end();
  const path = new URL(request.url, 'http://127.0.0.1').pathname;
  if (!path.startsWith(prefix)) return response.writeHead(404).end();
  const file = path.slice(prefix.length) || 'index.html';
  if (!/^[a-z-]+\.(html|css|js|mjs|svg)$/.test(file) || ['cloud-proxy.mjs', 'serve.mjs', 'verify.mjs', 'verify-workspace.mjs'].includes(file)) {
    return response.writeHead(404).end();
  }
  try {
    const bytes = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': mime[file.split('.').pop()], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch { response.writeHead(404).end(); }
});
server.listen(port, '127.0.0.1', () => console.log('CyberShield preview at http://127.0.0.1:' + port + prefix));

