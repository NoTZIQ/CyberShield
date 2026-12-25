'use strict';

(() => {
  const cases = {
    account: 'Final notice: Your account will be suspended today. Confirm your password at http://portal.example/verify.',
    supplier: 'Urgent: Payment required. Please use the new bank details. Keep this confidential.',
    qr: 'Scan the QR code now to claim your reward.'
  };
  const { create, band } = CyberWorkspace;
  const form = document.getElementById('simulation');
  const selector = document.getElementById('simulation-case');
  const output = document.getElementById('simulation-result');
  const content = document.getElementById('simulation-content');
  function update() {
    content.textContent = cases[selector.value];
    output.replaceChildren();
  }
  selector.addEventListener('change', update);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const { score, findings, urlFindings } = CyberShieldSecurity.analyzeMessage(content.textContent);
    output.replaceChildren(create('h3', band(score) + ' · ' + score + '/100'));
    const list = create('ul');
    for (const title of [...findings.map(rule => rule[1]), ...Array.from(urlFindings.values(), item => item.title)]) list.append(create('li', title));
    output.append(list);
  });
  update();
})();
