// The hero disc: one segment per project, with the logo star cut from the centre.
import { esc, calm } from './site.js';

const MID = 400, INNER = 286, OUTER = 392, TEXT = 339, GAP = 2.4, LIMIT = 6;
const point = (r, deg) => {
  const a = deg * Math.PI / 180;
  return `${(MID + r * Math.cos(a)).toFixed(2)} ${(MID + r * Math.sin(a)).toFixed(2)}`;
};
function band(r1, r2, from, to) {
  const large = to - from > 180 ? 1 : 0;
  return `M${point(r2, from)}A${r2} ${r2} 0 ${large} 1 ${point(r2, to)}L${point(r1, to)}A${r1} ${r1} 0 ${large} 0 ${point(r1, from)}Z`;
}
const star = r => `M400 ${400 - r}A${r} ${r} 0 0 0 ${400 + r} 400A${r} ${r} 0 0 0 400 ${400 + r}A${r} ${r} 0 0 0 ${400 - r} 400A${r} ${r} 0 0 0 400 ${400 - r}Z`;

export function drawDisc(host, projects, pages = []) {
  // Featured projects get a wider segment.
  const shown = [...projects].sort((a, b) => !!b.featured - !!a.featured).slice(0, LIMIT)
    .map(p => ({ ...p, href: `#project-${p.slug}` }));
  // With only a few projects, links to the rest of the site complete the ring.
  if (shown.length < 4) shown.push(...pages.slice(0, 4 - Math.min(shown.length, 3)));
  const weight = p => (p.featured ? 1.4 : 1);
  const total = shown.reduce((sum, p) => sum + weight(p), 0) || 1;
  let angle = -176;
  const segments = shown.map((project, i) => {
    const sweep = 360 * weight(project) / total;
    const from = angle + GAP / 2, to = angle + sweep - GAP / 2;
    angle += sweep;
    const mid = (from + to) / 2;
    const flip = Math.sin(mid * Math.PI / 180) > 0.05; // keep lower labels upright
    const room = (to - from) * Math.PI / 180 * TEXT * 0.86;
    // Long names switch to the condensed cut before they shrink.
    const wide = room / (project.name.length * 0.7);
    const narrow = wide < 32;
    const size = Math.min(44, narrow ? room / (project.name.length * 0.5) : wide);
    const r = flip ? TEXT + size * 0.35 : TEXT - size * 0.35;
    const arc = flip
      ? `M${point(r, to)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${point(r, from)}`
      : `M${point(r, from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(r, to)}`;
    return { mid, html: `<a class="segment" href="${esc(project.href)}" data-mid="${mid}" style="--i:${i}" aria-label="Open ${esc(project.name)}">
      <path d="${band(INNER, OUTER, from, to)}"/><path id="arc${i}" d="${arc}" class="arc"/>
      <text${narrow ? ' class="narrow"' : ''} font-size="${size.toFixed(1)}"><textPath href="#arc${i}" startOffset="50%">${esc(project.name)}</textPath></text></a>` };
  });
  host.innerHTML = `<svg viewBox="0 0 800 800" role="group" aria-label="Projects">
    <circle cx="400" cy="400" r="258" class="track"/>
    <g class="pointer"><path d="${band(247, 269, -22, 22)}"/></g>
    <path class="core" fill-rule="evenodd" d="M400 172A228 228 0 1 1 399.9 172Z${star(204)}"/>
    ${segments.map(s => s.html).join('')}</svg>`;

  const pointer = host.querySelector('.pointer');
  let turn = segments[0]?.mid ?? 0;
  pointer.style.transform = `rotate(${turn}deg)`;
  const aim = event => {
    const segment = event.target.closest?.('.segment');
    if (!segment) return;
    const target = Number(segment.dataset.mid);
    turn += ((target - turn) % 360 + 540) % 360 - 180; // shortest way round
    pointer.style.transform = `rotate(${turn}deg)`;
  };
  host.addEventListener('pointerover', aim);
  host.addEventListener('focusin', aim);
}

// Lightspeed on arrival, then a still field of stars.
export function drawStars(canvas) {
  const context = canvas.getContext('2d');
  const styles = getComputedStyle(document.documentElement);
  const colors = [styles.getPropertyValue('--cream'), styles.getPropertyValue('--cream'), styles.getPropertyValue('--orange')];
  const DURATION = 1400;
  const stars = Array.from({ length: 220 }, (_, i) => ({
    angle: Math.random() * Math.PI * 2, distance: Math.sqrt(Math.random()), size: 0.6 + Math.random() * 1.3, color: colors[i % 3]
  }));
  let started = 0;
  function paint(progress) {
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, w, h);
    const reach = Math.hypot(w, h) / 2;
    const left = (1 - progress) ** 3;
    context.lineCap = 'round';
    for (const s of stars) {
      const end = s.distance * reach * (1 - left * 0.75);
      const start = end * (1 - left * 0.7);
      const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
      context.globalAlpha = 0.35 + s.size * 0.25;
      context.strokeStyle = s.color;
      context.lineWidth = s.size;
      context.beginPath();
      context.moveTo(w / 2 + cos * start, h / 2 + sin * start);
      context.lineTo(w / 2 + cos * end + 0.01, h / 2 + sin * end);
      context.stroke();
    }
  }
  let progress = calm() ? 1 : 0;
  function step(now) {
    started ||= now;
    progress = Math.min(1, (now - started) / DURATION);
    paint(progress);
    if (progress < 1) requestAnimationFrame(step);
  }
  progress === 1 ? paint(1) : requestAnimationFrame(step);
  new ResizeObserver(() => paint(progress)).observe(canvas);
}
