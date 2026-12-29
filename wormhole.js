(() => {
  'use strict';

  const canvas = document.getElementById('wormhole');
  const hero = document.getElementById('hero');
  if (!canvas || !hero) return;

  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrowScreen = window.matchMedia('(max-width: 700px)');
  const stars = [];
  const COUNT = 330;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let frame = 0;
  let lastTime = 0;
  let running = false;
  let pointerX = 0;
  let pointerY = 0;

  const rand = (min, max) => min + Math.random() * (max - min);
  function resetStar(star, initial = false) {
    star.x = rand(-1, 1);
    star.y = rand(-1, 1);
    star.z = initial ? rand(0.035, 1) : 1;
    star.previousZ = star.z;
    star.hue = Math.random() < 0.3 ? 29 : rand(185, 215);
    star.radius = rand(0.5, 1.8);
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.7);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now, staticFrame = false) {
    if (!running && !staticFrame) return;
    if (running) frame = requestAnimationFrame(draw);
    if (now - lastTime < 28) return;
    const elapsed = lastTime ? Math.min((now - lastTime) / 16.67, 2.5) : 1;
    lastTime = now;

    context.clearRect(0, 0, width, height);
    const centerX = width * (0.52 + pointerX * 0.012);
    const centerY = height * (0.52 + pointerY * 0.012);
    const focal = Math.max(width, height) * 0.56;
    const speed = narrowScreen.matches ? 0.012 : 0.018;
    const isLight = false;

    for (const star of stars) {
      star.previousZ = star.z;
      star.z -= speed * elapsed;
      if (star.z <= 0.018) {
        resetStar(star);
        continue;
      }

      const scale = focal / star.z;
      const x = centerX + star.x * scale;
      const y = centerY + star.y * scale;
      if (x < -30 || x > width + 30 || y < -30 || y > height + 30) {
        resetStar(star);
        continue;
      }

      const oldScale = focal / star.previousZ;
      const oldX = centerX + star.x * oldScale;
      const oldY = centerY + star.y * oldScale;
      const depth = 1 - star.z;
      const alpha = Math.min(0.82, 0.16 + depth * 0.66);
      const tail = Math.min(narrowScreen.matches ? 28 : 46, Math.max(1.5, (oldScale - scale) * 0.15));
      const dx = x - centerX;
      const dy = y - centerY;
      const length = Math.hypot(dx, dy) || 1;
      const endX = x - (dx / length) * tail;
      const endY = y - (dy / length) * tail;

      context.beginPath();
      context.moveTo(oldX, oldY);
      context.lineTo(endX, endY);
      context.strokeStyle = isLight
        ? `hsla(${star.hue === 29 ? 28 : 35}, ${star.hue === 29 ? 78 : 38}%, ${star.hue === 29 ? 40 : 34}%, ${alpha})`
        : `hsla(${star.hue}, 82%, ${star.hue === 28 ? 68 : 77}%, ${alpha})`;
      context.lineWidth = star.radius + depth * (narrowScreen.matches ? 0.7 : 1.1);
      context.lineCap = 'round';
      context.stroke();
    }

    const time = now * 0.00022;
    const radius = Math.min(width, height) * 0.22;
    const glow = context.createRadialGradient(centerX, centerY, radius * 0.12, centerX, centerY, radius * 2.15);
    glow.addColorStop(0, 'rgba(5, 9, 17, 0.98)');
    glow.addColorStop(0.18, 'rgba(8, 19, 33, 0.93)');
    glow.addColorStop(0.26, 'rgba(38, 123, 169, 0.24)');
    glow.addColorStop(0.34, 'rgba(232, 146, 74, 0.13)');
    glow.addColorStop(0.53, 'rgba(44, 104, 153, 0.12)');
    glow.addColorStop(1, 'rgba(7, 13, 22, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.save();
    context.translate(centerX, centerY);
    context.rotate(time);
    context.globalCompositeOperation = 'screen';
    for (let ring = 0; ring < 4; ring += 1) {
      const rx = radius * (0.48 + ring * 0.19);
      const ry = rx * (0.22 + ring * 0.025);
      context.beginPath();
      context.ellipse(0, 0, rx, ry, 0, Math.PI * (0.03 + ring * 0.16), Math.PI * (1.05 + ring * 0.16));
      context.strokeStyle = ring % 2
        ? `rgba(97, 190, 224, ${0.25 - ring * 0.035})`
        : `rgba(238, 153, 82, ${0.31 - ring * 0.045})`;
      context.lineWidth = ring === 0 ? 2.4 : 1.2;
      context.shadowBlur = ring === 0 ? 22 : 11;
      context.shadowColor = ring % 2 ? '#67c5e8' : '#ed9a55';
      context.stroke();
    }
    context.restore();

    const core = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 0.62);
    core.addColorStop(0, 'rgba(2, 5, 11, 1)');
    core.addColorStop(0.72, 'rgba(3, 8, 16, 0.98)');
    core.addColorStop(0.88, 'rgba(11, 27, 43, 0.86)');
    core.addColorStop(1, 'rgba(11, 27, 43, 0)');
    context.fillStyle = core;
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.62, 0, Math.PI * 2);
    context.fill();
  }

  function start() {
    if (running || reduceMotion.matches || document.hidden) return;
    running = true;
    lastTime = 0;
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
    context.clearRect(0, 0, width, height);
  }

  function updateMotion() {
    if (reduceMotion.matches || document.hidden || !hero.getClientRects().length) stop();
    else start();
  }

  const themeObserver = new MutationObserver(() => {
    if (reduceMotion.matches) draw(performance.now(), true);
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  for (let i = 0; i < COUNT; i += 1) {
    const star = {};
    resetStar(star, true);
    stars.push(star);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(hero);
  resize();
  reduceMotion.addEventListener?.('change', updateMotion);
  narrowScreen.addEventListener?.('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) updateMotion();
    else stop();
  }, { threshold: 0 });
  visibilityObserver.observe(hero);
  hero.addEventListener('pointermove', event => {
    const rect = hero.getBoundingClientRect();
    pointerX = (event.clientX - rect.left) / rect.width - 0.5;
    pointerY = (event.clientY - rect.top) / rect.height - 0.5;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; }, { passive: true });
  updateMotion();
})();