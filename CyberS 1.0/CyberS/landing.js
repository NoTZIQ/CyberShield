'use strict';

const samples = {
  routine: 'The project meeting has moved to Thursday. The agenda is in the team calendar.',
  account: 'Final notice: Your account will be suspended today. Confirm your password at http://account.example/verify.',
  payment: 'Urgent: Payment required. Please use the new bank details and keep this confidential.'
};
const demo = document.getElementById('demo');
const sample = document.getElementById('demo-sample');
const message = document.getElementById('demo-message');
const result = document.getElementById('demo-result');
function loadSample() {
  message.value = samples[sample.value];
  result.replaceChildren();
}
sample.addEventListener('change', loadSample);
demo.addEventListener('submit', event => {
  event.preventDefault();
  const assessment = CyberShieldSecurity.analyzeMessage(message.value);
  const heading = document.createElement('h3');
  heading.textContent = assessment.score + '/100 risk index';
  const list = document.createElement('ul');
  for (const title of [...assessment.findings.map(rule => rule[1]), ...Array.from(assessment.urlFindings.values(), signal => signal.title)]) {
    const item = document.createElement('li');
    item.textContent = title;
    list.append(item);
  }
  if (!list.children.length) {
    const item = document.createElement('li');
    item.textContent = 'No scored indicators. Verify unexpected requests independently.';
    list.append(item);
  }
  result.replaceChildren(heading, list);
});
loadSample();

const field = document.getElementById('network-field');
const stage = field.parentElement;
const drawing = field.getContext?.('2d');
if (drawing) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const nodes = [[55,108],[100,65],[173,82],[260,63],[348,112],[63,246],[110,322],[211,351],[324,310],[363,221]];
  function draw(x = 210, y = 210) {
    drawing.clearRect(0, 0, 420, 420);
    drawing.strokeStyle = '#78b3ff65';
    drawing.fillStyle = '#a7e9fc';
    for (const [index, [left, top]] of nodes.entries()) {
      const [nextX, nextY] = nodes[(index + 1) % nodes.length];
      drawing.beginPath();
      drawing.moveTo(left, top);
      drawing.lineTo(nextX, nextY);
      drawing.stroke();
      const distance = Math.hypot(x - left, y - top);
      drawing.globalAlpha = Math.max(0.35, 1 - distance / 245);
      drawing.beginPath();
      drawing.arc(left, top, distance < 95 ? 3 : 2, 0, 2 * Math.PI);
      drawing.fill();
      drawing.globalAlpha = 1;
    }
  }
  let frame;
  stage.addEventListener('pointermove', event => {
    if (motion.matches) return;
    const box = stage.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      stage.dataset.tilt = x < .35 ? 'left' : x > .65 ? 'right' : 'center';
      draw(x * 420, y * 420);
    });
  });
  stage.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    delete stage.dataset.tilt;
    draw();
  });
  draw();
}

