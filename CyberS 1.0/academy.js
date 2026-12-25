'use strict';

(() => {
  const lessons = [
    ['Phishing', 'Foundation', 'Verify unexpected requests through an independently obtained address. Look at the actual hostname, sender, and action requested.', 'A message says your account is locked. What should you do?', ['Open the service independently', 'Open the link to learn more']],
    ['Social engineering', 'Foundation', 'Pressure, secrecy, and borrowed authority can short-circuit ordinary verification.', 'A manager asks you to bypass payment review. What comes first?', ['Confirm through a known channel', 'Follow the instruction immediately']],
    ['Firewalls', 'Intermediate', 'A firewall enforces traffic policy between systems or network zones. Keep permitted paths narrow and documented.', 'Which rule is easier to justify?', ['Allow only the needed service and source', 'Allow every inbound connection']],
    ['Access control lists', 'Intermediate', 'An access control list describes who or what can perform a given operation. Rule order matters where first-match processing is used.', 'What should you check before moving a rule?', ['How the platform evaluates rule order', 'Only the name assigned to the rule']],
    ['Network security', 'Intermediate', 'Segmentation limits how far a compromise can spread. Place administrative systems and public services behind appropriate boundaries.', 'Where should sensitive administration occur?', ['Through a restricted management network', 'On the same open network as visitors']],
    ['Password security', 'Foundation', 'Use long, unique passwords. A password manager can generate and store them so reuse is unnecessary.', 'Which practice limits damage from a breach?', ['Use a unique password for each account', 'Reuse one complex password everywhere']],
    ['Multi-factor authentication', 'Foundation', 'MFA requires an additional factor. Reject unexpected approval prompts and investigate them through official channels.', 'You receive an unexpected approval prompt. What should you do?', ['Reject and report it', 'Approve it to stop the prompts']],
    ['Encryption', 'Intermediate', 'Encryption protects information when keys remain controlled. Separate key management from access to encrypted data.', 'What is essential beyond selecting an encryption algorithm?', ['Protect the keys and manage access', 'Store the decryption key beside the public ciphertext']],
    ['Malware awareness', 'Foundation', 'Treat unexpected attachments as untrusted. Verify the sender and follow your organization’s reporting process.', 'How should you handle an unexpected installer?', ['Keep it unopened and verify the request', 'Run it to see what it installs']],
    ['Zero trust', 'Intermediate', 'Authorize access to each resource on the basis of identity, device, and policy. An internal address alone is insufficient.', 'What should justify access to a sensitive resource?', ['Verified identity and policy for the resource', 'A connection from the office network alone']],
    ['Digital privacy', 'Foundation', 'Data minimization keeps fewer sensitive records exposed. Store only information that has a defined purpose and retention period.', 'What should a basic scan history retain?', ['Only the summary needed for review', 'Full messages and credentials by default']],
    ['Incident response', 'Intermediate', 'Preserve evidence, report promptly, and coordinate containment through the established incident process.', 'After opening a suspicious document, what helps responders?', ['Record what happened and contact the security team', 'Delete the original message and say nothing']]
  ];
  const id = name => document.getElementById(name);
  const { create, read, write } = CyberWorkspace;
  const key = 'cybershield_learning_v1';
  const completed = new Set(read('localStorage', key, []));
  const level = id('lesson-level');
  const list = id('lesson-list');
  const prompt = id('lesson-content');

  function render() {
    list.replaceChildren();
    id('lesson-progress').textContent = completed.size + ' of ' + lessons.length + ' lessons completed';
    const milestone = id('lesson-milestone');
    milestone.textContent = completed.size === lessons.length ? 'Learning path completed' : completed.size >= 6 ? 'Six-lesson milestone earned' : '';
    milestone.hidden = !milestone.textContent;
    id('lesson-meter').value = completed.size;
    lessons.forEach(([title, difficulty], index) => {
      if (level.value && level.value !== difficulty) return;
      const button = create('button', title + (completed.has(index) ? ' · Complete' : ''), 'button secondary');
      button.type = 'button';
      button.onclick = () => openLesson(index);
      list.append(button);
    });
  }
  function openLesson(index) {
    const [title, difficulty, content, question, answers] = lessons[index];
    prompt.replaceChildren(create('p', difficulty, 'product-kicker'), create('h2', title), create('p', content), create('h3', question));
    const result = create('p');
    result.setAttribute('role', 'status');
    const actions = create('div', '', 'actions');
    for (const correct of (index % 2 ? [false, true] : [true, false])) {
      const button = create('button', answers[Number(!correct)], 'button secondary');
      button.type = 'button';
      button.onclick = () => {
        if (!correct) { result.textContent = 'Try again. ' + content; return; }
        completed.add(index);
        const saved = write('localStorage', key, [...completed]);
        result.textContent = 'Correct. ' + (saved ? 'Lesson completed.' : 'Progress is available for this page only.');
        render();
      };
      actions.append(button);
    }
    prompt.append(actions, result);
    prompt.focus();
  }
  level.onchange = render;
  render();
})();
