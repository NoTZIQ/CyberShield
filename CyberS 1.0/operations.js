'use strict';

(() => {
  const drill = document.getElementById('operations-drill');
  const detail = document.getElementById('drill-detail');
  const locations = [
    ['Account impersonation', 'Inspect a destination before entering credentials. Compare its actual host with the service address you already use.', 'inspector.html', 'Inspect a URL'],
    ['Payment redirection', 'Verify changes to payment details with a supplier contact already on file. Review the From and Reply-To domains for inconsistencies.', 'headers.html', 'Review headers'],
    ['QR credential request', 'Read the surrounding message for pressure and credential requests. Verify through the official service instead of scanning an unexpected code.', 'analyzer.html', 'Review a message']
  ];
  const buttons = [...drill.querySelectorAll('button')];
  const { create } = CyberWorkspace;
  function select(index) {
    drill.dataset.region = String(index);
    for (const [position, button] of buttons.entries()) button.setAttribute('aria-pressed', String(index === position));
    const [title, description, href, label] = locations[index];
    const link = create('a', label, 'text-link');
    link.href = href;
    detail.replaceChildren(create('h3', title), create('p', description), link);
  }
  for (const [index, button] of buttons.entries()) button.addEventListener('click', () => select(index));
  select(0);
})();
