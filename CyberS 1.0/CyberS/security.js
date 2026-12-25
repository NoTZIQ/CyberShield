'use strict';

globalThis.CyberShieldSecurity = (() => {
  const shorteners = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly', 'tiny.cc', 'shorturl.at', 'rb.gy', 'lnkd.in', 's.id']);
  const brands = {
    paypal: ['paypal.com'], microsoft: ['microsoft.com', 'microsoftonline.com', 'live.com'],
    apple: ['apple.com', 'icloud.com'], amazon: ['amazon.com', 'amazon.co.uk', 'amazon.de'],
    netflix: ['netflix.com'], google: ['google.com', 'gmail.com'], facebook: ['facebook.com', 'fb.com'],
    instagram: ['instagram.com'], dhl: ['dhl.com'], fedex: ['fedex.com'],
    dropbox: ['dropbox.com'], whatsapp: ['whatsapp.com']
  };
  const riskyEndings = new Set(['zip', 'mov', 'top', 'xyz', 'click', 'work', 'support', 'gq', 'tk', 'rest', 'fit', 'cam']);
  const redirectKeys = /^(?:url|target|redirect|redirect_url|redirect_uri|return|returnurl|next|continue|dest|destination|goto)$/i;
  const fileEnding = /\.(?:exe|scr|js|jse|vbs|vbe|bat|cmd|ps1|msi|iso|img|dmg|apk|jar|hta|docm|xlsm|pptm|zip|rar|7z|pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g)$/i;

  function trimProse(value) {
    value = value.replace(/[.,!?;]+$/, '');
    while (value.endsWith(')') && value.split(')').length > value.split('(').length) value = value.slice(0, -1);
    return value;
  }

  function extractUrls(text, limit, includeFileLikeDomains = false) {
    const tokens = /(?:[a-z][a-z\d+.-]*:\/\/|(?:javascript|data|mailto):|\/\/)[^\s<>"']+|(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:xn--[\p{L}\p{N}-]+|[\p{L}]{2,}|\d{1,3})(?![\p{L}\p{N}_-])(?::\d+)?(?:[/?#][^\s<>"']*)?/giu;
    const urls = new Set();
    for (const match of text.matchAll(tokens)) {
      if (/[@\p{L}\p{N}_.-]/u.test(text[match.index - 1] || '')) continue;
      const raw = trimProse(match[0]);
      const explicit = /^(?:[a-z][a-z\d+.-]*:\/\/|(?:javascript|data|mailto):|\/\/|www\.)/i.test(raw);
      if (!explicit && !includeFileLikeDomains && fileEnding.test(raw)) continue;
      urls.add(raw);
      if (urls.size === limit) break;
    }
    return [...urls];
  }

  function assess(raw, index) {
    const invalid = {
      index, raw, host: 'Unparsed address', score: null, level: 'unknown', status: 'UNPARSED',
      findings: [{ title: 'Unparsed address', detail: 'Enter a valid HTTP or HTTPS URL or domain.' }]
    };
    const explicitScheme = /^(?:[a-z][a-z\d+.-]*:\/\/|(?:javascript|data|mailto|file):)/i.test(raw);
    const normalized = explicitScheme ? raw : 'https://' + raw.replace(/^\/\//, '');
    let parsed;
    try { parsed = new URL(normalized); } catch { return invalid; }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      invalid.findings[0].detail = 'This address uses a scheme other than HTTP or HTTPS.';
      return invalid;
    }
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    const findings = [];
    const add = (id, title, detail, points, severity = 'medium') => findings.push({ id, title, detail, points, severity });
    if (parsed.protocol === 'http:') add('http', 'Unencrypted HTTP', 'The URL uses a connection without HTTPS transport encryption.', 9);
    if (shorteners.has(host)) add('shortener', 'Link shortener', 'The visible address hides the final destination.', 18, 'high');
    if (/^\[|^\d+(?:\.\d+){3}$/.test(host)) add('ip', 'IP address as hostname', 'The link uses a numeric IPv4 or IPv6 address in place of a domain name.', 22, 'high');
    const displayHost = raw.replace(/^(?:https?:)?\/\//i, '').split(/[/?#]/, 1)[0].split('@').pop();
    if (/\p{Script=Latin}/u.test(displayHost) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(displayHost)) add('mixed-script', 'Possible mixed-script homograph', 'The displayed address mixes Latin and Cyrillic or Greek letters. Verify the hostname through a known source.', 15, 'high');
    if (host.split('.').some(label => label.startsWith('xn--'))) add('idn', 'Internationalized hostname', 'The address contains a Punycode label. Compare the domain with one you obtained independently.', 12);
    if (/^https?:\/\/[^/?#]*%[0-9a-f]{2}/i.test(raw)) add('encoded-host', 'Percent-encoding in address authority', 'Encoded characters before the path can obscure the visible hostname or credentials.', 10);
    if (parsed.username || parsed.password) add('userinfo', 'Embedded URL credentials', 'User information appears before the actual hostname.', 25, 'high');
    if (parsed.port) add('port', 'Non-default port', 'The address explicitly specifies port ' + parsed.port + '.', 8);
    if (host.length > 45 || host.split('.').length >= 5) add('host-complexity', 'Complex hostname', 'The hostname has many labels or is unusually long.', 7, 'low');
    if (riskyEndings.has(host.split('.').at(-1))) add('ending', 'Domain ending to review', 'Review this domain ending alongside other evidence.', 5, 'low');
    for (const [brand, roots] of Object.entries(brands)) {
      const trusted = roots.some(root => host === root || host.endsWith('.' + root));
      if (!trusted && new RegExp('(?:^|[.-])' + brand + '(?=[.\\d-]|$)').test(host)) {
        add('brand', 'Possible brand impersonation', 'The hostname contains ' + brand + ' outside its listed domains.', 20, 'high');
        break;
      }
    }
    for (const [key, value] of parsed.searchParams) {
      if (!redirectKeys.test(key)) continue;
      let external = false;
      try { external = new URL(value, parsed.origin).origin !== parsed.origin; } catch {}
      add('redirect', 'Redirect parameter', external ? 'The parameter points to a different origin.' : 'The parameter may control where the link sends you.', external ? 14 : 5);
      break;
    }
    if (/\\|[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/u.test(raw)) add('obfuscation', 'Unusual address characters', 'Backslashes or invisible direction marks can obscure the visible URL.', 15);
    if (raw.length > 180) add('length', 'Long URL', 'Long paths or query strings can make a URL harder to review.', 5, 'low');
    const score = Math.min(100, findings.reduce((sum, finding) => sum + finding.points, 0));
    const level = score >= 70 ? 'critical' : score >= 45 ? 'high' : score >= 20 ? 'moderate' : 'low';
    const status = { low: 'LOW SIGNAL', moderate: 'REVIEW', high: 'HIGH CONCERN', critical: 'CRITICAL' }[level];
    return { index, raw, normalized: parsed.href, host, protocol: parsed.protocol.slice(0, -1).toUpperCase(), score, level, status, findings, path: parsed.pathname, port: parsed.port || 'Default', queryCount: [...parsed.searchParams.keys()].length };
  }

  function inspectHeaders(text) {
    const fields = new Map();
    let name;
    for (const line of text.split(/\r\n|\n|\r/)) {
      if (!line.trim()) break;
      if (/^[ \t]/.test(line) && name) {
        const values = fields.get(name);
        values[values.length - 1] += ' ' + line.trim();
        continue;
      }
      const field = /^([\w-]+):[ \t]*(.*)$/.exec(line);
      if (!field) { name = undefined; continue; }
      name = field[1].toLowerCase();
      if (!fields.has(name)) fields.set(name, []);
      fields.get(name).push(field[2]);
    }
    const mailboxDomain = value => {
      const addresses = value.match(/[\w.!#$%&'*+/=?^{}|~-]+@[\w.-]+\.[\w-]+/g) || [];
      if (addresses.length !== 1) return '';
      return addresses[0].split('@').pop().toLowerCase().replace(/\.$/, '');
    };
    const from = (fields.get('from') || []).map(mailboxDomain).filter(Boolean);
    const reply = (fields.get('reply-to') || []).map(mailboxDomain).filter(Boolean);
    const findings = [];
    if (from.length === 1 && reply.length === 1 && from[0] !== reply[0]) findings.push('From and Reply-To use different domains. Confirm the reply address through a known contact.');
    if ((fields.get('from') || []).length > 1) findings.push('More than one From header appears in the message.');
    const authentication = (fields.get('authentication-results') || []).map(header => ({
      server: header.split(';')[0].trim(),
      results: [...header.matchAll(/;\s*(spf|dkim|dmarc)\s*=\s*([a-z]+)\b/gi)].map(match => match[1].toUpperCase() + ' ' + match[2].toLowerCase())
    })).filter(entry => entry.results.length);
    return { fieldCount: fields.size, from, reply, authentication, findings };
  }

  const messageRules = [
    [13, 'Time pressure', /\b(?:urgent|immediately|final notice|act now|expires? today|within \d+ hours?)\b/i],
    [17, 'Threat of account disruption', /\b(?:account|mailbox|access)\b.{0,45}\b(?:locked|suspended|disabled|closed|terminated)\b/i],
    [24, 'Request for credentials or a verification code', /\b(?:send|share|provide|enter|submit|confirm|reply with)\b.{0,45}\b(?:password|passcode|pin|otp|security code|verification code|login credentials)\b/i],
    [18, 'Payment pressure', /\b(?:redelivery fee|payment required|payment failed|overdue invoice|gift cards?)\b/i],
    [22, 'Changed payment instructions', /\b(?:new|updated|changed)\s+(?:bank|payment|wire|routing|account)\s+(?:details|instructions|number)\b/i],
    [12, 'QR code scan request', /\bscan\b.{0,40}\bqr[\s-]*code\b/is],
    [20, 'Request for sensitive personal information', /\b(?:send|share|provide|submit)\b.{0,50}\b(?:social security number|passport number|date of birth|card details|cvv)\b/i],
    [15, 'Request for remote access', /\b(?:remote access|allow access to your device|install this software|screen sharing tool)\b/i],
    [12, 'Unexpected prize or reward', /\b(?:you (?:have )?won|claim your (?:prize|reward)|unclaimed funds)\b/i],
    [15, 'Request to bypass verification', /\b(?:keep this confidential|do not tell anyone|do not contact your bank|use only this link)\b/i],
    [20, 'Potentially risky attachment reference', /\b[\w-][\w.-]*\.(?:exe|scr|jse?|vbs|bat|cmd|ps1|msi|iso|apk|jar|hta|docm|xlsm|pptm|zip|rar|7z)(?![\w.-])/i]
  ];

  function analyzeMessage(text) {
    const normalized = text.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    const findings = messageRules.filter(([, , pattern]) => pattern.test(normalized));
    const links = extractUrls(text, 20).map((raw, index) => assess(raw, index + 1));
    const urlFindings = new Map();
    for (const link of links) {
      for (const finding of link.findings) {
        if (finding.points > (urlFindings.get(finding.id)?.points || 0)) urlFindings.set(finding.id, finding);
      }
    }
    const hyperlinkPatterns = [
      /\[([^\]\r\n]{1,250})\]\(\s*(https?:\/\/[^\s)]+)\s*\)/gi,
      /<a\b[^>]{0,400}\shref\s*=\s*["'](https?:\/\/[^"'<>\s]+)["'][^>]{0,300}>\s*([^<>]{1,250})<\/a\s*>/gi
    ];
    for (const [index, pattern] of hyperlinkPatterns.entries()) {
      for (const match of text.matchAll(pattern)) {
        const [label, destination] = index === 0 ? [match[1], match[2]] : [match[2], match[1]];
        const visibleAddress = extractUrls(label.trim(), 1)[0];
        if (!visibleAddress || visibleAddress !== label.trim()) continue;
        const shown = assess(visibleAddress, 0);
        const actual = assess(destination, 0);
        if (shown.score === null || actual.score === null || shown.host === actual.host || actual.host.endsWith('.' + shown.host)) continue;
        urlFindings.set('mismatched-label', { title: 'Displayed link host differs from destination', detail: 'A Markdown or HTML link displays a different host from the address it points to.', points: 24 });
        break;
      }
    }
    const score = Math.min(100, findings.reduce((total, [weight]) => total + weight, 0) +
      [...urlFindings.values()].reduce((total, finding) => total + finding.points, 0));
    return { normalized, findings, links, urlFindings, score };
  }
  return { extractUrls, assess, inspectHeaders, analyzeMessage };
})();
