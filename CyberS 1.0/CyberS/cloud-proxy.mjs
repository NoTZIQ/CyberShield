import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const { OPENAI_API_KEY: apiKey, CYBERSHIELD_ORIGIN: origin, OPENAI_MODEL: model } = process.env;
if (!apiKey || !model || !origin || new URL(origin).origin !== origin || !/^https?:\/\//.test(origin)) {
  throw new Error('Set OPENAI_API_KEY, OPENAI_MODEL, and CYBERSHIELD_ORIGIN (an exact HTTP(S) origin).');
}
const server = createServer({ requestTimeout: 15000 }, async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const permittedHost = request.headers.host === '127.0.0.1:8787';
  if (!permittedHost || request.headers.origin !== origin) return response.writeHead(403).end();
  response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Vary', 'Origin');
  if (request.method === 'OPTIONS' && ['/chat', '/models'].includes(request.url)) {
    response.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    response.setHeader('Access-Control-Allow-Private-Network', 'true');
    return response.writeHead(204).end();
  }
  if (request.method === 'GET' && request.url === '/models') {
    return response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ models: [model] }));
  }
  if (request.method !== 'POST' || request.url !== '/chat') return response.writeHead(404).end();
  if (request.headers['content-type'] !== 'application/json') return response.writeHead(415).end();
  const now = Date.now();
  requests = requests.filter(time => now - time < 60000);
  if (requests.length >= 4 || inFlight >= 1) return response.writeHead(429).end();
  requests.push(now);
  inFlight++;
  const controller = new AbortController();
  response.once('close', () => controller.abort());
  try {
    let bytes = 0;
    const chunks = [];
    for await (const chunk of request) {
      bytes += chunk.length;
      if (bytes > 64000) {
        response.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!payload || payload.model !== model || !Array.isArray(payload.messages) || !payload.messages.length || payload.messages.length > 9 ||
        payload.messages.some(item => !item || !['system', 'user', 'assistant'].includes(item.role) || typeof item.content !== 'string' || item.content.length > 16000)) {
      return response.writeHead(400).end();
    }
    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: payload.messages, stream: true, store: false, max_output_tokens: 900 }),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(110000)])
    });
    if (!upstream.ok || !upstream.body) return response.writeHead(502).end();
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    await pipeline(Readable.fromWeb(upstream.body), response);
  } catch (error) {
    if (!response.headersSent && !response.destroyed) response.writeHead(error instanceof SyntaxError ? 400 : 502).end();
  } finally { inFlight--; }
});
let requests = [];
let inFlight = 0;
server.listen(8787, '127.0.0.1', () => console.log('CyberShield AI proxy listening on 127.0.0.1:8787'));

