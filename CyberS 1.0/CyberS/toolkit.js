'use strict';

(() => {
  const id = name => document.getElementById(name);
  const security = CyberShieldSecurity;
  const mode = id('tool-mode');
  const input = id('tool-input');
  const output = id('tool-output');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-_';
  let version = 0;

  function password(length) {
    if (!Number.isInteger(length) || length < 12 || length > 128) throw new Error('Choose a length from 12 to 128.');
    const safeLimit = 256 - 256 % alphabet.length;
    let result = '';
    const entropy = new Uint8Array(128);
    while (result.length < length) {
      crypto.getRandomValues(entropy);
      for (const byte of entropy) {
        if (byte < safeLimit) result += alphabet[byte % alphabet.length];
        if (result.length === length) return result;
      }
    }
  }

  function passwordFeedback(text) {
    const observations = [];
    if (text.length < 16) observations.push('Consider more length. A longer random password or passphrase is easier to make strong.');
    if (/(.)\1{2,}|password|qwerty|12345/i.test(text)) observations.push('An obvious repeat or common pattern was found.');
    if (!observations.length) observations.push('No simple length or repetition warning. Reuse and breach exposure require separate checks.');
    return observations.join('\n');
  }

  const tools = {
    'password-check': { label: 'Password to review', run: passwordFeedback },
    'password-generate': { label: 'Password length', initial: '20', run: text => password(Number(text)) },
    'url-decode': { label: 'Percent-encoded text', run: decodeURIComponent },
    'base64-encode': { label: 'UTF-8 text', run: text => btoa(String.fromCharCode(...new TextEncoder().encode(text))) },
    'base64-decode': { label: 'Base64 text', run: text => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(text), char => char.charCodeAt(0))) },
    'sha256': { label: 'Text to hash', run: async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), byte => byte.toString(16).padStart(2, '0')).join('') },
    'json': { label: 'JSON to format', run: text => JSON.stringify(JSON.parse(text), null, 2) },
    'email': { label: 'Original email headers', run: text => JSON.stringify(security.inspectHeaders(text), null, 2) },
    'domain': { label: 'One hostname or HTTP(S) address', run: text => {
      const [address, extra] = security.extractUrls(text.trim(), 2, true);
      if (!address || extra || address !== text.trim()) throw new Error('Enter exactly one hostname or HTTP(S) address.');
      const link = security.assess(address, 1);
      if (link.score === null) throw new Error('Enter a valid hostname or HTTP(S) address.');
      return JSON.stringify({ hostname: link.host, labels: link.host.split('.'), protocol: link.protocol, port: link.port, indicators: link.findings.map(signal => signal.title) }, null, 2);
    } },
    'ip': { label: 'IPv4 or IPv6 literal', run: text => {
      const address = text.trim();
      if (/^\d+\.\d+\.\d+\.\d+$/.test(address) && address.split('.').every(value => Number(value) <= 255 && String(Number(value)) === value)) return 'Valid IPv4 format';
      if (!/^[\da-f:.]+$/i.test(address) || !address.includes(':')) throw new Error('Enter a valid IP literal.');
      return 'Valid IPv6 format\nCanonical form: ' + new URL('http://[' + address + ']').hostname.slice(1, -1);
    } },
    'checklist': { label: 'Scenario', initial: 'suspicious message', run: text => 'Response checklist for ' + text.trim() + '\n[ ] Stop interacting with suspicious content.\n[ ] Preserve the original message and relevant timestamps.\n[ ] Verify through a trusted channel.\n[ ] Report through your incident process.\n[ ] Record actions and follow-up owners.' }
  };

  function reset() {
    version++;
    const tool = tools[mode.value];
    id('tool-label').textContent = tool.label;
    input.value = tool.initial || '';
    output.textContent = '';
    id('tool-status').textContent = '';
    id('tool-copy').disabled = true;
  }
  mode.addEventListener('change', reset);
  id('tool-form').addEventListener('submit', async event => {
    event.preventDefault();
    const request = ++version;
    output.textContent = '';
    id('tool-copy').disabled = true;
    id('tool-status').textContent = '';
    try {
      const result = await tools[mode.value].run(input.value);
      if (request !== version) return;
      output.textContent = result;
      id('tool-status').textContent = 'Output ready.';
      id('tool-copy').disabled = !result;
    } catch (error) {
      if (request === version) id('tool-status').textContent = error instanceof URIError ? 'The text contains invalid percent encoding.' : error.message;
    }
  });
  id('tool-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(output.textContent); CyberWorkspace.toast('Output copied.'); }
    catch { CyberWorkspace.toast('Copy is unavailable. Select the output manually.'); }
  });
  reset();
})();
