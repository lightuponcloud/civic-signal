// Background effects. Canvas only; no external assets. Respects prefers-reduced-motion (draws one still frame) and pauses when the tab is hidden.
export const prefersReducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function startStarfield(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, raf = 0, stars = [];
  const seed = (n) => { let s = 12345; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const rnd = seed();
  function resize() {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(220, (w * h) / 9000));
    stars = Array.from({ length: count }, () => ({ x: rnd() * w, y: rnd() * h, z: 0.2 + rnd() * 0.8, p: rnd() * Math.PI * 2, hue: rnd() < 0.15 ? 330 : rnd() < 0.5 ? 195 : 215 }));
  }
  function frame(t) {
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t / 900 * s.z + s.p);
      ctx.fillStyle = `hsla(${s.hue}, 90%, ${70 + 20 * s.z}%, ${0.25 + 0.55 * s.z * tw})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, 0.4 + s.z * 1.1, 0, Math.PI * 2); ctx.fill();
      s.y += 0.04 + s.z * 0.14; s.x += 0.02 * s.z;
      if (s.y > h + 2) { s.y = -2; s.x = rnd() * w; }
      if (s.x > w + 2) s.x = -2;
    }
  }
  resize();
  const still = prefersReducedMotion();
  if (still) frame(0);
  else {
    const loop = (t) => { frame(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  const onResize = () => { resize(); if (still) frame(0); };
  const onVis = () => { if (still) return; if (document.hidden) cancelAnimationFrame(raf); else { cancelAnimationFrame(raf); raf = requestAnimationFrame(function loop(t) { frame(t); raf = requestAnimationFrame(loop); }); } };
  globalThis.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVis);
  return () => { cancelAnimationFrame(raf); globalThis.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis); };
}

// Counts a number up to its final value once, for the headline figures.
export function countUp(el, target, format, ms = 1100) {
  if (prefersReducedMotion() || !Number.isFinite(target)) { el.textContent = format(target); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / ms));   // the first frame's timestamp can precede t0: never count backwards or below zero
    el.textContent = format(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
