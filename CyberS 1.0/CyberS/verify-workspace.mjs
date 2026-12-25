import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';
import { webcrypto } from 'node:crypto';

const root = new URL('./', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const voidTags = new Set(['meta','link','img','input','br','hr','source']);

class Element {
  constructor(tag, attrs = {}) {
    this.tag = tag;
    this.attrs = attrs;
    this.children = [];
    this.dataset = Object.fromEntries(Object.entries(attrs).filter(([name]) => name.startsWith('data-')).map(([name, value]) => [name.slice(5), value]));
    this.value = attrs.value || '';
    this.hidden = 'hidden' in attrs;
    this.maxLength = Number(attrs.maxlength);
    this.listeners = {};
    this.classList = { add() {}, remove() {}, toggle() { return true; } };
  }
  get childNodes() { return this.children; }
  get parentElement() { return this.parent; }
  get lastElementChild() { return this.children.at(-1); }
  get textContent() { return (this.text || '') + this.children.map(node => node.textContent).join(''); }
  set textContent(value) { this.replaceChildren(); this.text = String(value ?? ''); }
  append(...nodes) { for (const node of nodes) { node.remove(); this.children.push(node); node.parent = this; } }
  prepend(node) { node.remove(); this.children.unshift(node); node.parent = this; }
  remove() { if (this.parent) { this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; } }
  replaceChildren(...nodes) { for (const node of [...this.children]) node.remove(); this.text = ''; this.append(...nodes); }
  after(node) { const parent = this.parent; node.remove(); parent.children.splice(parent.children.indexOf(this) + 1, 0, node); node.parent = parent; }
  matches(query) {
    if (!query.startsWith('[')) return this.tag === query;
    const [, key, value] = /^\[([^=\]]+)(?:="([^"]+)")?\]$/.exec(query);
    const attribute = key.startsWith('data-') ? this.dataset[key.slice(5)] : this.attrs[key];
    return value ? attribute === value : attribute !== undefined;
  }
  querySelectorAll(query) { return this.children.flatMap(node => [...(node.matches(query) ? [node] : []), ...node.querySelectorAll(query)]); }
  querySelector(query) { return this.querySelectorAll(query)[0]; }
  closest(query) { return this.matches(query) ? this : this.parent?.closest(query); }
  setAttribute(name, value) { this.attrs[name] = value; }
  getAttribute(name) { return this.attrs[name]; }
  removeAttribute(name) { delete this.attrs[name]; }
  toggleAttribute(name, enabled) { if (enabled) this.setAttribute(name, ''); else this.removeAttribute(name); }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
  dispatchEvent(event) {
    this['on' + event.type]?.(event);
    for (const listener of this.listeners[event.type] || []) listener(event);
    if (event.bubbles) this.parent?.dispatchEvent(event);
  }
  fire(type, options = {}) { this.dispatchEvent({ type, target: this, preventDefault() {}, ...options }); }
  click() { this.fire('click'); }
  focus() {}
  close() {}
  showModal() {}
  reportValidity() {}
  setCustomValidity(message) { this.validationMessage = message; }
}
function parse(html) {
  const tree = new Element('document');
  const stack = [tree];
  const ids = {};
  for (const [token, tag, raw, text] of html.matchAll(/<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w-]*)([^>]*?)>|([^<]+)/gi)) {
    if (text) { stack.at(-1).text = (stack.at(-1).text || '') + text; continue; }
    if (!tag) continue;
    if (token.startsWith('</')) { assert.equal(stack.pop().tag, tag); continue; }
    const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, key, value]) => [key, value ?? '']));
    const node = new Element(tag, attrs);
    stack.at(-1).append(node);
    if (attrs.id) ids[attrs.id] = node;
    if (tag === 'input') { node.id = attrs.id; node.form = node.closest('form'); }
    if (tag === 'option' && node.parent.children.length === 1) node.parent.value = attrs.value ?? '';
    if (!voidTags.has(tag) && !token.endsWith('/>')) stack.push(node);
  }
  assert.equal(stack.length, 1);
  return { tree, ids };
}
function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}
const localStorage = storage();
const sessionStorage = storage();
const downloads = [];
let fakeModels = true;
let consentRequests = 0;
const clipboard = [];
const models = {
  listModels: async () => { if (!fakeModels) throw new TypeError('unavailable'); return ['fixture-model']; },
  loadBrowserModel: async (_, update) => { update({ progress: 1, text: 'Ready' }); return {}; },
  streamReply: async function* ({ provider, messages }) {
    if (provider === 'cloud') consentRequests++;
    assert.equal(messages[0].role,'system');
    yield 'First ';
    yield 'chunk';
  }
};
function load(page, hash = '') {
  const html = read(page);
  const { tree, ids } = parse(html);
  const document = {
    body: tree.querySelector('body'), documentElement: tree.querySelector('html'),
    getElementById: name => ids[name], createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
    createTextNode: value => Object.assign(new Element('#text'), { text: value }),
    querySelector: query => tree.querySelector(query),
    querySelectorAll: query => query === 'nav a' ? tree.querySelector('nav').querySelectorAll('a') : tree.querySelectorAll(query),
    addEventListener() {}
  };
  class TestURL extends URL { static createObjectURL(blob) { downloads.push(blob); return 'blob:test'; } static revokeObjectURL() {} }
  class TestOption extends Element { constructor(text, value) { super('option', { value }); this.textContent = text; } }
  const context = createContext({
    document, localStorage, sessionStorage, URL: TestURL, Blob, console, Option:TestOption,
    Event, TypeError, AbortController, AbortSignal, queueMicrotask, setTimeout() {}, clearTimeout() {},
    location:{ pathname:'/' + page, hash }, crypto:webcrypto, TextEncoder, TextDecoder, btoa, atob,
    navigator:{ clipboard:{ writeText:async value => clipboard.push(value) } }, confirm:() => true, matchMedia:() => ({ matches:false, addEventListener(){} }),
    addEventListener(){}, print(){}, models, FormData:class { get(key) { return key === 'route' ? 'known' : 'signal'; } }
  });
  context.window = context;
  for (const [, file] of html.matchAll(/<script[^>]*src="([^"]+)"/g)) {
    const source = file === 'assistant.js' ? read(file).replace(/^import .*;$/m, 'const { listModels, loadBrowserModel, streamReply } = models;') : read(file);
    new Script(source, { filename:file }).runInContext(context);
  }
  return { ids, context };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
for (const page of readdirSync(root).filter(name => name.endsWith('.html'))) load(page);

const demo = load('index.html').ids;
demo['demo-sample'].value = 'account';
demo['demo-sample'].fire('change');
demo.demo.fire('submit');
assert.match(demo['demo-result'].textContent, /risk index/);

for (const [page, form, input, type] of [['analyzer.html','message-form','message','Message'],['inspector.html','url-form','urls','URLs'],['headers.html','header-form','headers','Email']]) {
  const { ids, context } = load(page);
  ids['load-example'].click();
  assert(ids[input].value);
  ids['save-summary'].checked = true;
  ids[form].fire('submit');
  assert.equal(JSON.parse(sessionStorage.getItem('cybershield_latest_report')).type, type);
  const ai = ids.result.querySelectorAll('button').find(button => button.textContent === 'Analyze with AI');
  ai.click();
  assert.equal(context.location.href, 'assistant.html#evidence');
  assert.equal(JSON.parse(sessionStorage.getItem('cybershield_ai_evidence')).type, type);
}
const dashboard = load('dashboard.html').ids;
assert.equal(dashboard['metric-total'].textContent,'3');
dashboard['dashboard-range'].value = '14';
dashboard['dashboard-range'].fire('change');
assert.match(dashboard['dashboard-charts'].textContent,/14 days/);
const activityWidget = dashboard['dashboard-widgets'].querySelectorAll('input')[1];
activityWidget.checked = false;
activityWidget.fire('change',{bubbles:true});
assert.equal(load('dashboard.html').ids['dashboard-charts'].querySelector('[data-widget="activity"]').hidden,true);
dashboard['operations-drill'].querySelectorAll('button')[1].click();
assert.match(dashboard['drill-detail'].textContent,/Payment redirection/);

const history = load('history.html').ids;
const picks = history.history.querySelectorAll('input');
for (const pick of picks.slice(0,2)) { pick.checked = true; pick.fire('change'); }
assert.match(history['history-compare'].textContent,/difference|same risk index/);
history['type-filter'].value = 'Email';
history['type-filter'].fire('change');
history.export.click();
assert.match(await downloads.at(-1).text(), /,Email,/);

const reports = load('reports.html').ids;
reports['save-report'].click();
const savedReports = JSON.parse(localStorage.getItem('cybershield_saved_reports_v1'));
assert.equal(savedReports.length, 1);
assert.match(reports['report-preview'].textContent, /Email assessment/);
reports['delete-report'].click();
assert.equal(JSON.parse(localStorage.getItem('cybershield_saved_reports_v1')).length, 0);

const toolkit = load('toolkit.html').ids;
toolkit['tool-mode'].value = 'sha256';
toolkit['tool-mode'].fire('change');
toolkit['tool-input'].value = 'abc';
toolkit['tool-form'].fire('submit');
await tick();
assert.equal(toolkit['tool-output'].textContent,'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

const academy = load('academy.html').ids;
academy['lesson-list'].querySelector('button').click();
academy['lesson-content'].querySelector('button').click();
assert.match(load('academy.html').ids['lesson-progress'].textContent,/1 of 12/);

const ai = load('assistant.html','#evidence').ids;
assert.equal(ai['ai-evidence'].hidden,false);
fakeModels = false;
ai['ai-check'].click();
await tick();
assert.match(ai['ai-status-text'].textContent,/Connection failed/);
fakeModels = true;
ai['ai-provider'].value = 'cloud';
ai['ai-provider'].fire('change');
ai['ai-check'].click();
await tick();
ai['ai-model'].value = 'fixture-model';
ai['ai-model'].fire('change');
ai['ai-form'].fire('submit');
await tick();
assert.equal(consentRequests,0);
ai['ai-consent'].checked = true;
ai['ai-remember'].checked = true;
ai['ai-form'].fire('submit');
await tick();
assert.equal(consentRequests,1);
assert.match(ai['ai-log'].textContent,/First chunk/);
assert.match(load('assistant.html').ids['ai-log'].textContent,/First chunk/);
console.log('Passed simulated DOM workflows: initialization, landing sample, all three scanners, AI evidence handoff, dashboard period, history compare/CSV, toolkit hash, lesson persistence, provider errors, cloud consent, and chat persistence.');

