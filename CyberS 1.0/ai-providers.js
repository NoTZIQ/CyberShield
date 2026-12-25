const browserLibrary = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';

function loopback(port) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Enter a local port between 1024 and 65535.');
  return 'http://127.0.0.1:' + port;
}

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, credentials: 'omit', redirect: 'error', cache: 'no-store' });
  if (!response.ok) throw new Error('Provider returned HTTP ' + response.status + '. Check its configuration and model.');
  return response;
}

export async function* readLines(stream) {
  if (!stream) throw new Error('The provider returned an empty stream.');
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      if (pending.length > 262144) throw new Error('The provider returned an oversized event.');
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) if (line.trim()) yield line.trim();
      if (done) break;
    }
    if (pending.trim()) yield pending.trim();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function listModels(provider, port) {
  if (provider === 'browser') {
    if (!navigator.gpu || !await navigator.gpu.requestAdapter()) throw new Error('WebGPU is unavailable. Try Ollama or the rule-based scanner.');
    const { prebuiltAppConfig } = await import(browserLibrary);
    return prebuiltAppConfig.model_list.filter(item => /^(Qwen|SmolLM|Llama-3.2)/.test(item.model_id) && /(?:0\.5B|0\.6B|1B|1\.5B|360M)/.test(item.model_id))
      .map(item => item.model_id);
  }
  const base = provider === 'ollama' ? loopback(port) : loopback(8787);
  const response = await request(base + (provider === 'ollama' ? '/api/tags' : '/models'), { signal: AbortSignal.timeout(6000) });
  const result = await response.json();
  if (!Array.isArray(result.models)) throw new Error('The provider did not return a model list.');
  return result.models.map(item => typeof item === 'string' ? item : item?.name).filter(item => typeof item === 'string').slice(0, 100);
}

export async function loadBrowserModel(model, onProgress) {
  const { CreateMLCEngine } = await import(browserLibrary);
  return CreateMLCEngine(model, { initProgressCallback: onProgress });
}

export async function* streamReply({ provider, port, model, messages, signal, engine }) {
  if (provider === 'browser') {
    signal.throwIfAborted();
    const stop = () => engine.interruptGenerate();
    signal.addEventListener('abort', stop, { once: true });
    try {
      const chunks = await engine.chat.completions.create({ messages, stream: true, max_tokens: 650, temperature: 0.35 });
      for await (const item of chunks) {
        signal.throwIfAborted();
        if (item.choices[0]?.delta.content) yield item.choices[0].delta.content;
      }
    } finally { signal.removeEventListener('abort', stop); }
    return;
  }

  const local = provider === 'ollama';
  const response = await request((local ? loopback(port) : loopback(8787)) + (local ? '/api/chat' : '/chat'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ model, messages, stream: true, ...(local ? { options: { num_predict: 650, temperature: 0.35 } } : {}) })
  });
  let completed = false;
  for await (const line of readLines(response.body)) {
    if (!local && !line.startsWith('data:')) continue;
    const data = local ? line : line.slice(5).trim();
    if (data === '[DONE]') { completed = true; break; }
    const event = JSON.parse(data);
    if (event.error || /^(error|response\.failed)$/.test(event.type || '')) throw new Error('The provider could not complete this response.');
    if (local && event.message?.content) yield event.message.content;
    if (!local && event.type === 'response.output_text.delta' && event.delta) yield event.delta;
    if (local ? event.done : ['response.completed', 'response.incomplete'].includes(event.type)) { completed = true; break; }
  }
  if (!completed) throw new Error('The provider disconnected before completing the response.');
}
