'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const security = globalThis.CyberShieldSecurity;
  const historyKey = 'cybershield_summary_history_v1';
  const workspace = CyberWorkspace;
  const { band } = workspace;
  const dateLabel = value => new Date(value).toLocaleString();

  function add(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function list(parent, entries) {
    if (!entries.length) return;
    const container = add(parent, 'ul', '');
    for (const entry of entries) add(container, 'li', entry);
  }

  function showScore(parent, score) {
    const category = band(score);
    const tone = category.toLowerCase().replaceAll(' ', '-');
    add(parent, 'p', category + ' · ' + score + '/100', 'score ' + tone);
    const gauge = add(parent, 'progress', '', 'risk-gauge ' + tone);
    gauge.max = 100;
    gauge.value = score;
    gauge.setAttribute('aria-label', 'Risk index ' + score + ' out of 100');
  }

  function download(filename, contents, type) {
    const href = URL.createObjectURL(new Blob([contents], { type }));
    const anchor = add(document.body, 'a', '');
    anchor.href = href;
    anchor.download = filename;
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  function addAiHandoff(parent, getReport) {
    const button = add(parent, 'button', 'Analyze with AI', 'button secondary ai-handoff');
    button.type = 'button';
    button.addEventListener('click', () => {
      const report = getReport();
      if (!report) return;
      if (workspace.write('sessionStorage', 'cybershield_ai_evidence', report)) window.location.href = 'assistant.html#evidence';
      else workspace.toast('Session storage is unavailable. Download the redacted assessment to review it manually.');
    });
    return button;
  }

  function loadHistory() {
    try {
      const records = JSON.parse(localStorage.getItem(historyKey) || '[]');
      return records.filter(row => row && Number.isFinite(Date.parse(row.analyzedAt || row.timestamp)) &&
        Number.isInteger(row.score) && row.score >= 0 && row.score <= 100)
        .map(row => ({ analyzedAt: new Date(row.analyzedAt || row.timestamp).toISOString(), score: row.score, type: ['Message', 'URLs', 'Email'].includes(row.type) ? row.type : 'Message' }))
        .slice(0, 30);
    } catch { return []; }
  }


  function analyzeMessage(text, result) {
    const { normalized, findings, links, urlFindings, score } = security.analyzeMessage(text);
    showScore(result, score);
    const evidence = findings.map(([points, title, pattern]) => ({ points, title, detail: normalized.match(pattern)[0] }));
    evidence.push(...urlFindings.values());
    if (evidence.length) {
      add(result, 'h3', 'Scored evidence', 'result-title');
      for (const { points, title, detail } of evidence) {
        const row = add(result, 'details', '', 'evidence-item');
        add(row, 'summary', title + ' (+' + points + ')');
        add(row, 'p', detail);
      }
      add(result, 'p', 'Points are added once per rule and capped at 100. This is an indicator score, not a confidence percentage.');
    }
    else add(result, 'p', 'No scored indicators were found. Verify unexpected requests independently.');
    if (links.length) {
      add(result, 'h3', 'Extracted destinations');
      list(result, links.map(link => link.host));
    }
    const analyzedAt = new Date().toISOString();
    const recommendations = new Set();
    if (findings.some(([, title]) => /credential|personal information/i.test(title))) recommendations.add('Keep passwords and one-time codes private. Open the official service independently.');
    if (findings.some(([, title]) => /payment/i.test(title))) recommendations.add('Confirm the request using a known phone number before moving money.');
    if (findings.some(([, title]) => /attachment|remote access/i.test(title))) recommendations.add('Leave the file unopened and report the request through your security channel.');
    if (links.length) recommendations.add('Use a known address to reach the service. Review the parsed host before trusting the link.');
    if (!recommendations.size) recommendations.add('Verify any unexpected request through a known contact.');
    add(result, 'h3', 'Recommended actions', 'result-title');
    list(result, [...recommendations]);
    return {
        analyzedAt,
      type: 'Message',
        score,
        signals: [
          ...findings.map(([points, title]) => ({ title, points })),
          ...Array.from(urlFindings.values(), ({ title, points }) => ({ title, points }))
        ],
        destinationCount: links.length,
        recommendations: [...recommendations]
      };
  }

  function saveAssessment(report, result) {
    const savedForReports = workspace.write('sessionStorage', 'cybershield_latest_report', report);
    if (!byId('save-summary')?.checked) return savedForReports;
    const { analyzedAt, score, type } = report;
    try {
      const records = [{ analyzedAt, score, type }, ...loadHistory()].slice(0, 30);
      localStorage.setItem(historyKey, JSON.stringify(records));
      add(result, 'p', 'Summary saved.');
    } catch { add(result, 'p', 'Local storage is unavailable. The summary could not be saved.'); }
    return savedForReports;
  }

  function inspectUrls(text, result) {
    const addresses = security.extractUrls(text, 21, true);
    if (!addresses.length) {
      add(result, 'p', 'Enter a URL or a domain to inspect.');
      return;
    }
    const links = addresses.slice(0, 20).map((raw, index) => security.assess(raw, index + 1));
    links.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    const parsed = links.filter(link => link.score !== null);
    add(result, 'p', `${parsed.length} of ${links.length} addresses parsed. Results are ordered by risk score.`);
    if (addresses.length > 20) add(result, 'p', 'Only the first 20 unique addresses were inspected. Submit the remaining addresses separately.');
    links.forEach(link => {
      const item = add(result, 'article', '', 'result-link');
      add(item, 'h3', link.host);
      if (link.score !== null) showScore(item, link.score);
      list(item, link.findings.map(finding => finding.title + ' · ' + finding.detail));
      if (!link.findings.length) add(item, 'p', 'No structural indicators found.');
      const details = add(item, 'details', '', 'url-details');
      add(details, 'summary', 'Address details');
      if (link.score !== null) {
        add(details, 'p', `${link.protocol} · Port ${link.port.toLowerCase()} · ${link.queryCount} query parameters`);
      }
      const address = add(details, 'code', link.raw);
      address.dir = 'ltr';
    });
    if (!parsed.length) return;
    const highest = parsed[0];
    return {
      analyzedAt: new Date().toISOString(), type: 'URLs', score: highest.score,
      signals: highest.findings.map(({ title, points }) => ({ title, points })),
      destinationCount: links.length,
      recommendations: ['Review the highest-scoring destination first. Verify links through an independently obtained address.']
    };
  }

  function inspectHeaders(text, result) {
    const report = security.inspectHeaders(text);
    if (!report.fieldCount) {
      add(result, 'p', 'Paste the original email header block.');
      return;
    }
    add(result, 'p', 'From domain: ' + (report.from.join(', ') || 'Unavailable'));
    add(result, 'p', 'Reply-To domain: ' + (report.reply.join(', ') || 'Unavailable'));
    list(result, report.findings);
    add(result, 'h3', 'Reported authentication');
    if (!report.authentication.length) add(result, 'p', 'No SPF, DKIM, or DMARC results found.');
    list(result, report.authentication.map(entry => (entry.server || 'Unnamed server') + ' · ' + entry.results.join(', ')));
    add(result, 'p', 'Pasted headers can be altered. Use results from mail infrastructure you recognize.');
    const separator = /(?:\r\n|\n|\r(?!\n))[ \t]*(?:\r\n|\n|\r)/.exec(text);
    const body = separator ? text.slice(separator.index + separator[0].length) : '';
    const subject = /^Subject:[ \t]*(.*(?:\r?\n[ \t].*)*)/im.exec(separator ? text.slice(0, separator.index) : text)?.[1]?.replace(/\s+/g, ' ') || '';
    const message = security.analyzeMessage(subject + ' ' + body);
    const signals = report.findings.map(title => ({ title, points: 15 }));
    signals.push(...message.findings.map(([points, title]) => ({ title, points })));
    signals.push(...Array.from(message.urlFindings.values(), ({ points, title }) => ({ points, title })));
    const score = Math.min(100, message.score + report.findings.length * 15);
    add(result, 'h3', 'Combined email assessment', 'result-title');
    showScore(result, score);
    list(result, signals.map(signal => signal.title + ' (+' + signal.points + ')'));
    return {
      analyzedAt: new Date().toISOString(), type: 'Email', score, signals,
      recommendations: ['Confirm sender and reply addresses through a known contact before sharing information.']
    };
  }

  function bindForm(formId, inputId, run, exampleText) {
    const form = byId(formId);
    if (!form) return;
    const result = byId('result');
    const initial = [...result.childNodes];
    const input = byId(inputId);
    const counter = add(form, 'small', '', 'input-counter');
    input.after(counter);
    function updateCount() {
      counter.textContent = `${input.value.length.toLocaleString()} / ${input.maxLength.toLocaleString()} characters`;
    }
    updateCount();
    input.addEventListener('input', () => {
      input.setCustomValidity('');
      updateCount();
    });
    byId('load-example').addEventListener('click', () => {
      if (input.value.trim() && input.value !== exampleText && !window.confirm('Replace the current input with a practice example?')) return;
      input.value = exampleText;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      result.replaceChildren(...initial);
      input.focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const text = byId(inputId).value.trim();
      if (!text) {
        input.setCustomValidity('Enter content to analyze.');
        input.reportValidity();
        return;
      }
      result.replaceChildren();
      add(result, 'h2', 'Assessment');
      result.setAttribute('aria-busy', 'true');
      try {
        const assessment = run(text, result);
        if (assessment) {
          const report = { ...assessment, riskBand: band(assessment.score) };
          const savedForReports = saveAssessment(report, result);
          const actions = add(result, 'div', '', 'result-actions actions');
          const exportButton = add(actions, 'button', 'Download JSON', 'button secondary');
          exportButton.type = 'button';
          exportButton.addEventListener('click', () => download('cybershield-assessment.json', JSON.stringify(report, null, 2), 'application/json'));
          if (savedForReports) {
            const link = add(actions, 'a', 'Open reports', 'button secondary');
            link.href = 'reports.html';
          }
          const response = add(actions, 'a', 'Response guide', 'button secondary');
          response.href = 'response.html';
          addAiHandoff(actions, () => report);
          add(result, 'p', 'The JSON includes scores and rule names. Original message text, addresses, and links are excluded.');
          workspace.scanComplete(`${report.type} assessment · ${band(report.score)} (${report.score}/100)`);
        }
      } catch (error) {
        console.error('Assessment failed', error);
        add(result, 'p', 'The assessment could not be completed. Try a smaller input.');
      } finally {
        result.removeAttribute('aria-busy');
      }
    });
    form.addEventListener('reset', () => {
      result.replaceChildren(...initial);
      input.setCustomValidity('');
      queueMicrotask(updateCount);
      input.focus();
    });
  }

  function reports() {
    const history = byId('history');
    if (!history) return;
    const clear = byId('clear-history');
    const exportButton = byId('export');
    const filter = byId('risk-filter');
    const typeFilter = byId('type-filter');
    const sort = byId('report-sort');
    const count = byId('report-count');
    const search = byId('history-search');
    const compare = byId('history-compare');
    const selected = new Set();
    const identifier = row => [row.analyzedAt, row.type, row.score].join('|');
    let visible = [];

    function renderComparison(records) {
      const rows = records.filter(row => selected.has(identifier(row))).slice(0, 2);
      compare.replaceChildren();
      if (rows.length !== 2) {
        add(compare, 'p', rows.length ? 'Select one more scan to compare.' : 'Select two scans to compare their saved summaries.');
        return;
      }
      for (const row of rows) {
        const card = add(compare, 'section', '', 'comparison-item');
        add(card, 'h3', row.type + ' assessment');
        add(card, 'p', dateLabel(row.analyzedAt));
        showScore(card, row.score);
      }
      const delta = Math.abs(rows[0].score - rows[1].score);
      add(compare, 'p', delta ? delta + ' point difference. The index describes scored indicators.' : 'These scans have the same risk index.');
    }

    function render() {
      const records = loadHistory();
      const available = new Set(records.map(identifier));
      for (const id of selected) if (!available.has(id)) selected.delete(id);
      renderComparison(records);
      const query = search?.value.trim().toLowerCase() || '';
      visible = records.filter(row => (!filter.value || band(row.score) === filter.value) &&
        (!typeFilter.value || row.type === typeFilter.value) &&
        [row.analyzedAt, dateLabel(row.analyzedAt), row.score, band(row.score), row.type].join(' ').toLowerCase().includes(query));
      if (sort.value === 'score') visible.sort((a, b) => b.score - a.score || b.analyzedAt.localeCompare(a.analyzedAt));
      count.textContent = visible.length + ' of ' + records.length + ' assessments';
      history.replaceChildren();
      clear.disabled = !records.length;
      exportButton.disabled = !visible.length;
      if (records.length && !visible.length) {
        add(history, 'p', 'No assessments match these filters.', 'empty-state');
        return;
      }
      if (!records.length) {
        add(history, 'p', 'No saved assessments. Choose to save a summary in any analyzer to start building history.', 'empty-state');
        return;
      }
      const table = add(history, 'table', '');
      const head = add(add(table, 'thead', ''), 'tr', '');
      for (const title of ['Compare', 'Date', 'Scan', 'Risk band', 'Score', 'Actions']) add(head, 'th', title).scope = 'col';
      const body = add(table, 'tbody', '');
      for (const row of visible) {
        const tr = add(body, 'tr', '');
        const pick = add(add(tr, 'td', ''), 'input', '');
        pick.type = 'checkbox';
        const key = identifier(row);
        pick.checked = selected.has(key);
        pick.setAttribute('aria-label', 'Compare ' + row.type + ' assessment from ' + dateLabel(row.analyzedAt));
        pick.addEventListener('change', () => {
          if (pick.checked && selected.size >= 2) {
            pick.checked = false;
            workspace.toast('Deselect one assessment before adding another.');
            return;
          }
          if (pick.checked) selected.add(key);
          else selected.delete(key);
          renderComparison(records);
        });
        add(tr, 'td', dateLabel(row.analyzedAt));
        add(tr, 'td', row.type);
        add(tr, 'td', band(row.score));
        add(tr, 'td', row.score + '/100');
        const cell = add(tr, 'td', '');
        const remove = add(cell, 'button', 'Delete scan', 'button secondary');
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Delete ' + row.type + ' scan from ' + dateLabel(row.analyzedAt));
        remove.addEventListener('click', () => {
          if (!window.confirm('Delete this saved scan?')) return;
          try {
            const current = loadHistory();
            const index = current.findIndex(item => item.analyzedAt === row.analyzedAt && item.score === row.score && item.type === row.type);
            if (index !== -1) {
              current.splice(index, 1);
              localStorage.setItem(historyKey, JSON.stringify(current));
            }
            render();
            workspace.toast('Saved scan deleted.');
          } catch { workspace.toast('Local storage is unavailable.'); }
        });
      }
    }

    search?.addEventListener('input', render);
    filter.addEventListener('change', render);
    typeFilter.addEventListener('change', render);
    sort.addEventListener('change', render);
    window.addEventListener('storage', render);
    clear.addEventListener('click', () => {
      if (!window.confirm('Clear all saved assessment summaries?')) return;
      try { localStorage.removeItem(historyKey); render(); }
      catch { add(history, 'p', 'Local storage is unavailable.'); }
    });
    exportButton.addEventListener('click', () => {
      const csv = ['analyzed_at,type,risk_band,score', ...visible.map(row => [row.analyzedAt, row.type, band(row.score), row.score].join(','))].join('\r\n');
      download('cybershield-reports.csv', csv, 'text/csv;charset=utf-8');
    });
    render();
  }

  bindForm('message-form', 'message', analyzeMessage, 'Final notice: Your account will be suspended today. Confirm your password and security code at http://secure-account.example/verify.');
  bindForm('url-form', 'urls', inspectUrls, 'https://portal.example/account\nhttp://review.example:8080/verify');
  bindForm('header-form', 'headers', inspectHeaders, [
    'From: Support <support@example.com>', 'Reply-To: Review <review@example.net>',
    'Authentication-Results: mx.example.org; spf=pass; dkim=fail; dmarc=fail',
    'Subject: Final notice', '', 'Confirm your password to keep access to your account.'
  ].join('\n'));
  function reportBuilder() {
    const select = byId('report-source');
    if (!select) return;
    const preview = byId('report-preview');
    const latest = workspace.read('sessionStorage', 'cybershield_latest_report', null);
    const storageKey = 'cybershield_saved_reports_v1';
    const pin = byId('save-report');
    const remove = byId('delete-report');
    const idFor = report => [report.analyzedAt, report.type, report.score].join('|');
    let sources = [];
    const getReport = () => sources[select.value]?.record;
    function savedReports() {
      const records = workspace.read('localStorage', storageKey, []);
      return Array.isArray(records) ? records : [];
    }
    function refresh(preferred) {
      sources = [
        ...(latest ? [{ record: latest, origin: 'Latest scan' }] : []),
        ...savedReports().map(record => ({ record, origin: 'Saved report' })),
        ...loadHistory().map(record => ({ record, origin: 'Scan summary' }))
      ];
      select.replaceChildren();
      sources.forEach(({ record, origin }, index) => {
        const option = add(select, 'option', `${origin} · ${dateLabel(record.analyzedAt)} · ${record.type} · ${band(record.score)}`);
        option.value = index;
      });
      const selected = sources.findIndex(({ origin, record }) => origin === 'Saved report' && idFor(record) === preferred);
      if (sources.length) select.value = String(Math.max(0, selected));
      select.disabled = ai.disabled = byId('print-report').disabled = byId('download-json').disabled = !sources.length;
      render();
    }
    function render() {
      preview.replaceChildren();
      const report = getReport();
      const origin = sources[select.value]?.origin;
      pin.disabled = !report || savedReports().some(record => idFor(record) === idFor(report));
      remove.disabled = origin !== 'Saved report';
      if (!report) {
        add(preview, 'p', 'Run a phishing scan or save a summary to generate a report.');
        return;
      }
      showScore(preview, report.score);
      add(preview, 'p', `${report.type} assessment · ${dateLabel(report.analyzedAt)}`);
      if (report.signals?.length) {
        add(preview, 'h3', 'Scored evidence');
        list(preview, report.signals.map(signal => signal.title + ' (+' + signal.points + ')'));
      }
      if (report.recommendations?.length) {
        add(preview, 'h3', 'Recommended actions');
        list(preview, report.recommendations);
      }
      add(preview, 'p', 'Local heuristic assessment. Live reputation and sender identity were not verified.');
    }
    const ai = addAiHandoff(byId('print-report').parentElement, getReport);
    select.addEventListener('change', render);
    byId('print-report').addEventListener('click', () => window.print());
    byId('download-json').addEventListener('click', () => download('cybershield-report.json', JSON.stringify(getReport(), null, 2), 'application/json'));
    pin.addEventListener('click', () => {
      const report = getReport();
      if (!report) return;
      if (workspace.write('localStorage', storageKey, [report, ...savedReports()].slice(0, 20))) {
        refresh(idFor(report));
        workspace.toast('Redacted report saved on this device.');
      } else workspace.toast('Browser storage is unavailable.');
    });
    remove.addEventListener('click', () => {
      const report = getReport();
      if (!report || !confirm('Delete this saved report?')) return;
      if (workspace.write('localStorage', storageKey, savedReports().filter(record => idFor(record) !== idFor(report)))) {
        refresh();
        workspace.toast('Saved report deleted.');
      } else workspace.toast('Browser storage is unavailable.');
    });
    refresh();
  }

  function dashboard() {
    const charts = byId('dashboard-charts');
    if (!charts) return;
    const records = loadHistory();
    const range = byId('dashboard-range');
    const daysBack = Number(range.value) || 7;
    charts.replaceChildren();
    byId('overview-history').hidden = records.length > 0;
    byId('dashboard-metrics').hidden = records.length === 0;
    range.disabled = records.length === 0;
    if (!records.length) return;

    byId('metric-total').textContent = records.length;
    byId('metric-elevated').textContent = records.filter(row => row.score >= 45).length;
    byId('metric-latest').textContent = band(records[0].score);

    function chart(title, rows, maximum) {
      const card = add(charts, 'article', '', 'card chart');
      card.dataset.widget = 'risk';
      add(card, 'h3', title);
      const list = add(card, 'ul', '', 'chart-list');
      for (const { label, total, tone } of rows) {
        const row = add(list, 'li', '', 'chart-row');
        add(row, 'span', label);
        const bar = add(row, 'progress', '', 'chart-bar ' + (tone || ''));
        bar.max = maximum;
        bar.value = total;
        bar.setAttribute('aria-hidden', 'true');
        add(row, 'strong', total);
      }
    }

    chart('Risk distribution', workspace.levels.map(label => ({
      label,
      tone: label.toLowerCase().replaceAll(' ', '-'),
      total: records.filter(row => band(row.score) === label).length
    })), records.length);
    const days = Array.from({ length: daysBack }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (daysBack - 1 - index));
      return {
        label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        total: records.filter(row => new Date(row.analyzedAt).toDateString() === date.toDateString()).length
      };
    });
    const activity = add(charts, 'article', '', 'card chart');
    activity.dataset.widget = 'activity';
    add(activity, 'h3', 'Scan activity over ' + daysBack + ' days');
    const namespace = 'http://www.w3.org/2000/svg';
    const plot = document.createElementNS(namespace, 'svg');
    plot.setAttribute('viewBox', '0 0 340 100');
    plot.setAttribute('class', 'activity-line');
    plot.setAttribute('aria-hidden', 'true');
    const max = Math.max(1, ...days.map(day => day.total));
    const line = document.createElementNS(namespace, 'polyline');
    line.setAttribute('points', days.map((day, index) => (8 + index * (324 / (days.length - 1))) + ',' + (90 - day.total / max * 76)).join(' '));
    plot.append(line);
    activity.append(plot);
    const breakdown = add(activity, 'details', '', 'evidence-item');
    add(breakdown, 'summary', 'Daily counts');
    list(breakdown, days.map(day => day.label + ' · ' + day.total));
    if (records.length) addAiHandoff(activity, () => {
      const report = workspace.read('sessionStorage', 'cybershield_latest_report', null);
      return report || records[0];
    });

    const recent = add(charts, 'article', '', 'card recent-scans table-wrap');
    recent.dataset.widget = 'recent';
    add(recent, 'h3', 'Recent scans');
    const table = add(recent, 'table', '');
    const head = add(add(table, 'thead', ''), 'tr', '');
    for (const label of ['Scanned', 'Type', 'Risk band', 'Score']) add(head, 'th', label).scope = 'col';
    const rows = add(table, 'tbody', '');
    for (const record of records.slice(0, 5)) {
      const row = add(rows, 'tr', '');
      for (const value of [dateLabel(record.analyzedAt), record.type, band(record.score), record.score + '/100']) {
        add(row, 'td', value);
      }
    }
    applyDashboardWidgets();
  }

  const widgetSettings = byId('dashboard-widgets');
  function applyDashboardWidgets() {
    if (!widgetSettings) return;
    const widgets = [...widgetSettings.querySelectorAll('input')];
    for (const panel of byId('dashboard-charts').querySelectorAll('[data-widget]')) {
      panel.hidden = !widgets.some(widget => widget.value === panel.dataset.widget && widget.checked);
    }
  }
  if (widgetSettings) {
    const key = 'cybershield_dashboard_v1';
    const defaults = ['risk', 'activity', 'recent'];
    const preferences = workspace.read('localStorage', key, defaults);
    const controls = [...widgetSettings.querySelectorAll('input')];
    const enabled = Array.isArray(preferences) ? preferences : defaults;
    for (const control of controls) control.checked = enabled.includes(control.value);
    widgetSettings.addEventListener('change', () => {
      const selected = controls.filter(control => control.checked).map(control => control.value);
      if (!workspace.write('localStorage', key, selected)) workspace.toast('Widget choices apply to this page only.');
      applyDashboardWidgets();
    });
  }
  reports();
  reportBuilder();
  dashboard();
  byId('dashboard-range')?.addEventListener('change', dashboard);
  window.addEventListener('storage', event => {
    if (event.key === historyKey || event.key === null) dashboard();
  });
})();
