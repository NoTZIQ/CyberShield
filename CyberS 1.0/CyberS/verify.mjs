import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Script, createContext } from 'node:vm';
import { listModels, readLines, streamReply } from './ai-providers.js';

const root = new URL('./', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const pages = readdirSync(root).filter(name => name.endsWith('.html'));
assert.equal(pages.length, 14);
const fragments = [];
for (const page of pages) {
  const html = read(page);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'Duplicate IDs in ' + page);
  assert.match(html, /Content-Security-Policy/);
  if (page !== 'index.html') assert.equal([...html.matchAll(/aria-current="page"/g)].length, 1, page);
  for (const [, href] of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
    assert(!href.startsWith('/'), 'Absolute deployment path in ' + page);
    const [file, target] = href.split('#');
    assert(!file || existsSync(new URL(file, root)), 'Missing ' + href + ' from ' + page);
    if (target) fragments.push([file || page, target]);
  }
  for (const [, id] of html.matchAll(/\sfor="([^"]+)"/g)) assert(ids.includes(id), 'Unbound label ' + id + ' in ' + page);
}
for (const [page, fragment] of fragments) assert(read(page).includes('id="' + fragment + '"'), 'Missing fragment ' + fragment);
for (const file of readdirSync(root).filter(name => name.endsWith('.js') || name.endsWith('.mjs'))) {
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL(file, root))], { stdio: 'ignore' });
}
const context = createContext({ URL });
new Script(read('security.js')).runInContext(context);
const engine = context.CyberShieldSecurity;
assert.equal(engine.analyzeMessage('The agenda is ready for Thursday.').score, 0);
assert(engine.analyzeMessage('Final notice: Your account will be suspended today. Confirm your password.').score >= 45);
assert(engine.analyzeMessage('[example.org](https://different.example/a)').urlFindings.has('mismatched-label'));
assert(engine.analyzeMessage('<a href="https://different.example">example.org</a>').urlFindings.has('mismatched-label'));
assert(!engine.analyzeMessage('[example.org](https://mail.example.org)').urlFindings.has('mismatched-label'));
assert.equal(engine.assess('javascript:example', 1).score, null);
assert(engine.assess('http://127.0.0.1:8080/a', 1).findings.some(item => item.id === 'ip'));
const headers = engine.inspectHeaders('From: Sender <sender@example.org>\r\nReply-To: reply@example.net\r\nAuthentication-Results: mx.example.org;\r\n spf=pass; dkim=fail\r\n\r\nBody');
assert.equal(headers.findings.length, 1);
assert.equal(headers.authentication[0].results.join(','), 'SPF pass,DKIM fail');

const pendingSignal = new AbortController();
const chunks = (...parts) => new ReadableStream({ start(controller) {
  for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
  controller.close();
} });
assert.deepEqual(await Array.fromAsync(readLines(chunks('first\r\nsec', 'ond\n', 'last'))), ['first', 'second', 'last']);
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async (url, config) => {
    assert(url.startsWith('http://127.0.0.1:11434/'));
    assert.equal(config.redirect, 'error');
    if (url.endsWith('/api/tags')) return Response.json({ models: [{ name: 'test' }] });
    assert.equal(JSON.parse(config.body).stream, true);
    return new Response(chunks('{"message":{"content":"first "}}\n{"mess', 'age":{"content":"second"},"done":true}\n'));
  };
  assert.deepEqual(await listModels('ollama', 11434), ['test']);
  await assert.rejects(() => listModels('ollama', 20), /local port/);
  const options = { provider: 'ollama', model: 'test', port: 11434, messages: [], signal: pendingSignal.signal };
  assert.deepEqual(await Array.fromAsync(streamReply(options)), ['first ', 'second']);
  globalThis.fetch = async () => new Response(chunks('{"message":{"content":"partial"}}\n'));
  await assert.rejects(() => Array.fromAsync(streamReply(options)), /disconnected/);
  globalThis.fetch = async () => new Response(chunks('data: {"type":"response.output_text.delta","delta":"hello"}\n\ndata: {"type":"response.completed"}\n\n'));
  assert.deepEqual(await Array.fromAsync(streamReply({ ...options, provider: 'cloud' })), ['hello']);
  globalThis.fetch = async (url, config) => {
    return new Response(new ReadableStream({ start(controller) { config.signal.addEventListener('abort', () => controller.error(config.signal.reason)); } }));
  };
  const cancelled = assert.rejects(Array.fromAsync(streamReply(options)), { name: 'AbortError' });
  await new Promise(resolve => setImmediate(resolve));
  pendingSignal.abort();
  await cancelled;
} finally { globalThis.fetch = originalFetch; }

console.log('Passed: 14 pages, relative assets and anchors, form labels, JavaScript syntax, defensive detection, provider stream framing, loopback validation, and cancellation.');

