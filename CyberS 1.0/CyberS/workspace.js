'use strict';

globalThis.CyberWorkspace = (() => {
  const id = value => document.getElementById(value);
  const create = (tag, text, className) => {
    const node = document.createElement(tag);
    node.textContent = text || '';
    if (className) node.className = className;
    return node;
  };
  const read = (area, key, fallback) => {
    try { return JSON.parse(window[area].getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (area, key, value) => {
    try { window[area].setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };
  const levels = ['No indicators', 'Low', 'Suspicious', 'High', 'Critical'];
  const band = score => levels[score >= 70 ? 4 : score >= 45 ? 3 : score >= 20 ? 2 : score > 0 ? 1 : 0];
  const preferences = read('localStorage', 'cybershield_preferences', {});
  const system = matchMedia('(prefers-color-scheme: dark)');
  function theme() {
    document.documentElement.dataset.theme = preferences.theme === 'system' ? (system.matches ? 'dark' : 'light') : preferences.theme || 'dark';
    document.documentElement.dataset.motion = preferences.motion === false ? 'off' : 'system';
  }
  theme();
  system.addEventListener('change', theme);

  const toolbar = create('div', '', 'workspace-bar');
  const button = (label, action, style = 'button secondary') => {
    const control = create('button', label, style);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  };
  const dialog = create('dialog', '', 'workspace-dialog');
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  document.body.append(dialog);
  function open(title, contents) {
    const heading = create('h2', title);
    heading.id = 'dialog-title';
    const close = button('Close', () => dialog.close());
    dialog.replaceChildren(heading, contents, close);
    if (!dialog.open) dialog.showModal();
  }

  let timer;
  const status = create('div', '', 'toast');
  status.setAttribute('role', 'status');
  document.body.append(status);
  function toast(message) {
    status.textContent = message;
    status.classList.add('visible');
    clearTimeout(timer);
    timer = setTimeout(() => status.classList.remove('visible'), 3600);
  }

  const nav = [...document.querySelectorAll('nav a')];
  const groups = [
    ['Workspace', ['dashboard', 'history', 'reports']],
    ['Investigate', ['analyzer', 'inspector', 'headers', 'assistant', 'toolkit']],
    ['Learn & respond', ['intelligence', 'academy', 'response']],
    ['Preferences', ['settings', 'methodology']]
  ];
  const navigation = document.querySelector('nav');
  for (const [label, pages] of groups) {
    const group = create('div', '', 'nav-group');
    group.append(create('p', label, 'nav-label'));
    for (const page of pages) {
      const link = nav.find(item => item.getAttribute('href') === page + '.html');
      if (link) group.append(link);
    }
    navigation.append(group);
  }
  const icons = {
    grid: 'M3 3h8v8H3z M13 3h8v8h-8z M3 13h8v8H3z M13 13h8v8h-8z',
    mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
    link: 'M10 13l4-4 M8 15l-1 1a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0 M13 16a3 3 0 0 0 4 0l4-4a3 3 0 0 0-4-4l-1 1',
    radar: 'M12 2a10 10 0 1 0 10 10 M12 6a6 6 0 1 0 6 6 M12 12l8-8',
    clock: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20 M12 6v6l4 2',
    book: 'M12 6c-3-2-6-3-10-2v14c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v14',
    file: 'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h8',
    settings: 'M4 7h16 M4 12h16 M4 17h16 M8 4v6 M16 9v6 M10 14v6',
    info: 'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20 M12 11v6 M12 7v.1',
    flag: 'M5 22V3c5-4 8 4 14 0v11c-6 4-9-4-14 0',
    spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
    tool: 'M3 8h18v12H3z M8 8V4h8v4 M3 12h18 M10 11v3h4v-3'
  };
  const svgNamespace = 'http://www.w3.org/2000/svg';
  for (const target of document.querySelectorAll('[data-icon]')) {
    const data = icons[target.dataset.icon];
    if (!data) continue;
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('d', data);
    svg.append(path);
    target.replaceChildren(svg);
  }

  function search() {
    const content = create('div', '', 'palette');
    const input = create('input');
    input.type = 'search';
    input.placeholder = 'Find tools or pages';
    input.setAttribute('aria-label', 'Search workspace');
    const matches = create('ul');
    function filter() {
      const query = input.value.trim().toLowerCase();
      matches.replaceChildren();
      for (const item of nav) {
        const label = item.lastElementChild.textContent;
        if (!label.toLowerCase().includes(query)) continue;
        const row = create('li');
        const link = create('a', label);
        link.href = item.getAttribute('href');
        row.append(link);
        matches.append(row);
      }
      if (!matches.children.length) matches.append(create('li', 'No matching pages.'));
    }
    input.addEventListener('input', filter);
    input.addEventListener('keydown', event => {
      const first = matches.querySelector('a');
      if (first && (event.key === 'Enter' || event.key === 'ArrowDown')) {
        event.preventDefault();
        if (event.key === 'Enter') first.click();
        else first.focus();
      }
    });
    filter();
    content.append(input, matches);
    open('Search CyberShield', content);
    input.focus();
  }

  let alerts = read('sessionStorage', 'cybershield_alerts', []);
  function notifications() {
    const content = create('div', '', 'palette');
    const items = create('ul');
    if (!alerts.length) items.append(create('li', 'No new scan notifications.'));
    for (const text of alerts) items.append(create('li', text));
    content.append(items);
    if (alerts.length) content.append(button('Clear notifications', () => {
      alerts = [];
      write('sessionStorage', 'cybershield_alerts', alerts);
      notifications();
    }));
    open('Notifications', content);
  }
  function scanComplete(text) {
    alerts = [text, ...alerts].slice(0, 10);
    write('sessionStorage', 'cybershield_alerts', alerts);
    toast(text);
  }

  const tour = [
    ['Scan a message', 'Open the scanner and load the practice example to see scored evidence.', 'analyzer.html'],
    ['Inspect the destination', 'Use the URL analyzer to check the parsed hostname before deciding whether to trust a link.', 'inspector.html'],
    ['Review your reports', 'Save summaries only when useful and use Reports to print the latest assessment.', 'reports.html']
  ];
  function onboarding(step = 0) {
    const [title, text, url] = tour[step];
    const content = create('div', '', 'palette');
    content.append(create('p', text));
    const link = create('a', 'Open this tool', 'button secondary');
    link.href = url;
    content.append(link);
    if (step < tour.length - 1) content.append(button('Next', () => onboarding(step + 1)));
    else content.append(button('Finish', () => dialog.close()));
    open(title, content);
  }

  const collapse = button('Menu', () => {
    const collapsed = document.body.classList.toggle('collapsed');
    collapse.setAttribute('aria-expanded', String(!collapsed));
    write('sessionStorage', 'cybershield_collapsed', collapsed);
  });
  const collapsed = read('sessionStorage', 'cybershield_collapsed', false);
  document.body.classList.toggle('collapsed', collapsed);
  collapse.setAttribute('aria-expanded', String(!collapsed));
  collapse.setAttribute('aria-controls', 'workspace-nav');
  document.querySelector('nav').id = 'workspace-nav';
  const searchButton = button('Search workspace', search);
  searchButton.title = 'Search the workspace (Ctrl or Command + K)';
  toolbar.append(collapse, searchButton, button('Notifications', notifications), button('Tour', () => onboarding()));
  id('main').prepend(toolbar);
  if (!location.pathname.endsWith('/assistant.html')) {
    const assistant = create('a', '✧ CyberShield AI', 'button assistant-launch');
    assistant.href = 'assistant.html';
    document.body.append(assistant);
  }
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      search();
    }
  });

  const settings = id('preferences');
  if (settings) {
    id('theme').value = preferences.theme || 'dark';
    id('remember-default').checked = !!preferences.remember;
    id('motion-default').checked = preferences.motion !== false;
    settings.addEventListener('submit', event => {
      event.preventDefault();
      preferences.theme = id('theme').value;
      preferences.remember = id('remember-default').checked;
      preferences.motion = id('motion-default').checked;
      theme();
      const saved = write('localStorage', 'cybershield_preferences', preferences);
      if (!preferences.remember) {
        try { localStorage.removeItem('cybershield_history_optin_v1'); } catch {}
      }
      toast(saved ? 'Preferences saved.' : 'Preferences apply to this page. Browser storage is unavailable.');
    });
  }
  if (id('save-summary')) id('save-summary').defaultChecked = !!preferences.remember;

  const quiz = id('academy');
  if (quiz) {
    quiz.addEventListener('submit', event => {
      event.preventDefault();
      const answers = new FormData(quiz);
      const score = Number(answers.get('route') === 'known') + Number(answers.get('auth') === 'signal');
      const result = id('quiz-result');
      result.replaceChildren(create('h2', score + ' of 2 correct'));
      result.append(create('p', (answers.get('route') === 'known' ? 'Correct. ' : 'Review question 1. ') + 'Open the service through an address you already know.'));
      result.append(create('p', (answers.get('auth') === 'signal' ? 'Correct. ' : 'Review question 2. ') + 'A passing result describes one authentication check. A message can pass that check and still be phishing.'));
    });
    quiz.addEventListener('reset', () => { id('quiz-result').textContent = ''; });
  }

  const file = id('scan-file');
  if (file) {
    const area = file.closest('[data-upload]');
    let loadVersion = 0;
    async function load(selected) {
      const target = id(file.dataset.target);
      const version = ++loadVersion;
      area.removeAttribute('aria-busy');
      if (!selected || !/\.(txt|eml)$/i.test(selected.name) || selected.size > target.maxLength * 4) {
        toast('Choose a .txt or .eml file within the input limit.');
        return;
      }
      area.setAttribute('aria-busy', 'true');
      try {
        const contents = await selected.text();
        if (version !== loadVersion) return;
        if (!contents.trim() || contents.length > target.maxLength) {
          toast('The file is empty or exceeds ' + target.maxLength + ' characters.');
          return;
        }
        target.value = contents;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.focus();
        toast('File loaded locally.');
      } catch {
        if (version === loadVersion) toast('The browser could not read this file.');
      } finally {
        if (version === loadVersion) area.removeAttribute('aria-busy');
      }
    }
    file.form.addEventListener('reset', () => {
      loadVersion++;
      area.removeAttribute('aria-busy');
    });
    file.addEventListener('change', () => { if (file.files.length) load(file.files[0]); file.value = ''; });
    area.addEventListener('dragover', event => { event.preventDefault(); area.classList.add('dragging'); });
    area.addEventListener('dragleave', () => area.classList.remove('dragging'));
    area.addEventListener('drop', event => {
      event.preventDefault();
      area.classList.remove('dragging');
      load(event.dataTransfer.files[0]);
    });
  }

  const checklist = id('response-checklist');
  if (checklist) {
    const scenario = id('response-scenario');
    const cards = [...checklist.querySelectorAll('[data-scenario]')];
    const progress = id('response-progress');
    const key = 'cybershield_response_v1';
    const status = read('sessionStorage', key, {});
    if (cards.some(card => card.dataset.scenario === status.scenario)) scenario.value = status.scenario;
    function render() {
      for (const card of cards) {
        card.hidden = card.dataset.scenario !== scenario.value;
        if (card.hidden) continue;
        const steps = [...card.querySelectorAll('input')];
        const done = steps.filter(step => step.checked).length;
        progress.textContent = `${done} of ${steps.length} steps completed`;
      }
    }
    const steps = [...checklist.querySelectorAll('input')];
    for (const step of steps) step.checked = Array.isArray(status.done) && status.done.includes(step.id);
    function save() {
      write('sessionStorage', key, { scenario: scenario.value, done: steps.filter(step => step.checked).map(step => step.id) });
      render();
    }
    scenario.addEventListener('change', save);
    checklist.addEventListener('change', save);
    id('reset-response').addEventListener('click', () => {
      for (const step of steps) if (!step.closest('[data-scenario]').hidden) step.checked = false;
      save();
    });
    render();
  }

  return { band, levels, read, write, scanComplete, toast, create };
})();
