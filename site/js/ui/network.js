// Animated network of countries: node size = how much news traffic, edge colour = how friendly the pair has been over the last 52 weeks
// (cyan friendly, magenta hostile), edge brightness = strength. Drawn on a canvas; no external libraries.
import { prefersReducedMotion } from './fx.js';

const lerp = (a, b, t) => a + (b - a) * t;
const toneColor = (tone, alpha) => {
  const k = Math.max(-1, Math.min(1, tone / 3));             // -3 .. +3 Goldstein points
  const r = k >= 0 ? lerp(160, 92, k) : lerp(160, 255, -k), g = k >= 0 ? lerp(190, 225, k) : lerp(190, 111, -k), b = k >= 0 ? lerp(210, 255, k) : lerp(210, 177, -k);
  return `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;
};

export function mountNetwork(box, { nodes, edges, names, onSelect }) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('tabindex', '0');
  const say = document.createElement('div');
  say.className = 'visually-hidden'; say.setAttribute('aria-live', 'polite');
  box.append(canvas, say);
  const ctx = canvas.getContext('2d');
  const idx = new Map(nodes.map((c, i) => [c, i]));
  const N = nodes.length;
  const toneSum = new Float64Array(N), vol = new Float64Array(N);
  const E = edges.filter((e) => idx.has(e.a) && idx.has(e.b)).map((e) => ({ a: idx.get(e.a), b: idx.get(e.b), tone: e.tone, events: e.events }));
  for (const e of E) for (const k of [e.a, e.b]) { toneSum[k] += e.tone * e.events; vol[k] += e.events; }
  const nodeTone = nodes.map((_, i) => (vol[i] ? toneSum[i] / vol[i] : 0));
  const maxVol = Math.max(...vol, 1);
  const maxEv = Math.max(...E.map((e) => e.events), 1);
  // force layout: friendlier pairs sit closer; everything repels; gentle pull to the centre
  const px = nodes.map((_, i) => Math.cos((i / N) * 6.283) * 0.5), py = nodes.map((_, i) => Math.sin((i / N) * 6.283) * 0.5);
  const vx = new Float64Array(N), vy = new Float64Array(N);
  function relax(iters) {
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        let dx = px[i] - px[j], dy = py[i] - py[j]; const d2 = dx * dx + dy * dy + 1e-4, f = 0.0016 / d2, d = Math.sqrt(d2);
        dx /= d; dy /= d; vx[i] += dx * f; vy[i] += dy * f; vx[j] -= dx * f; vy[j] -= dy * f;
      }
      for (const e of E) {
        const dx = px[e.b] - px[e.a], dy = py[e.b] - py[e.a], d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
        const rest = 0.34 - 0.07 * Math.max(-1, Math.min(1, e.tone / 3)), w = 0.02 * Math.min(1, e.events / (maxEv * 0.35) + 0.2), f = (d - rest) * w;
        vx[e.a] += (dx / d) * f; vy[e.a] += (dy / d) * f; vx[e.b] -= (dx / d) * f; vy[e.b] -= (dy / d) * f;
      }
      for (let i = 0; i < N; i++) { vx[i] += -px[i] * 0.01; vy[i] += -py[i] * 0.01; vx[i] *= 0.82; vy[i] *= 0.82; px[i] += vx[i]; py[i] += vy[i]; }
    }
  }
  relax(380);
  // Spread the settled layout over the whole disc: keep each country's neighbours (angular order, inner/outer order) but even out the crowding.
  (function spread() {
    const ang = px.map((x, i) => Math.atan2(py[i], x)), rad = px.map((x, i) => Math.hypot(x, py[i]));
    const byAng = [...ang.keys()].sort((a, b) => ang[a] - ang[b]), byRad = [...rad.keys()].sort((a, b) => rad[a] - rad[b]);
    const A = new Float64Array(N), Rr = new Float64Array(N);
    byAng.forEach((i, k) => { A[i] = (k / N) * 6.283185 + 0.3; });
    byRad.forEach((i, k) => { Rr[i] = 0.2 + 0.8 * Math.sqrt((k + 1) / N); });
    for (let i = 0; i < N; i++) { px[i] = Math.cos(A[i]) * Rr[i]; py[i] = Math.sin(A[i]) * Rr[i]; }
  })();
  let w = 0, h = 0, hover = -1, sel = -1, raf = 0, visible = true;
  const still = prefersReducedMotion();
  const parts = E.filter((e) => e.events > maxEv * 0.06).slice(0, 160).map((e) => ({ e, t: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, v: 0.0016 + Math.random() * 0.0022 }));
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = box.clientWidth; h = box.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const bounds = () => { let m = 0.1; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(px[i]), Math.abs(py[i])); return m; };
  let scale = 1;
  const X = (i, t) => w / 2 + (px[i] + Math.sin(t / 2600 + i) * 0.006) * scale, Y = (i, t) => h / 2 + (py[i] + Math.cos(t / 3100 + i * 1.7) * 0.006) * scale;
  const R = (i) => 3.2 + Math.sqrt(vol[i] / maxVol) * 9;
  function draw(t) {
    scale = (Math.min(w, h) / 2 - 34) / bounds();
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    for (const e of E) {
      const act = hover < 0 && sel < 0 ? 1 : (e.a === hover || e.b === hover || e.a === sel || e.b === sel) ? 1.6 : 0.18;
      const a = (0.1 + 0.55 * Math.min(1, Math.abs(e.tone) / 3)) * act;
      ctx.strokeStyle = toneColor(e.tone, Math.min(0.95, a));
      ctx.lineWidth = 0.5 + 2.2 * Math.sqrt(e.events / maxEv);
      ctx.beginPath(); ctx.moveTo(X(e.a, t), Y(e.a, t)); ctx.lineTo(X(e.b, t), Y(e.b, t)); ctx.stroke();
    }
    if (!still) for (const p of parts) {
      p.t += p.v * p.dir * (p.e.tone < 0 ? 1.8 : 1); if (p.t > 1) p.t -= 1; if (p.t < 0) p.t += 1;
      const e = p.e, x = lerp(X(e.a, t), X(e.b, t), p.t), y = lerp(Y(e.a, t), Y(e.b, t), p.t);
      ctx.fillStyle = toneColor(e.tone * 1.4, 0.95); ctx.beginPath(); ctx.arc(x, y, p.e.tone < 0 ? 2 : 1.6, 0, 6.283); ctx.fill();
    }
    for (let i = 0; i < N; i++) {
      const x = X(i, t), y = Y(i, t), r = R(i), on = i === hover || i === sel;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
      g.addColorStop(0, toneColor(nodeTone[i] * 1.5, on ? 0.85 : 0.5)); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = on ? '#fff' : toneColor(nodeTone[i] * 1.5, 1); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = on ? 2 : 1; ctx.stroke();
      if (on || vol[i] > maxVol * 0.18) {
        ctx.font = `${on ? 700 : 500} ${on ? 14 : 11}px ui-monospace, Consolas, monospace`; ctx.textAlign = 'center';
        ctx.fillStyle = on ? '#fff' : 'rgba(234,242,252,.85)'; ctx.fillText(on ? (names[nodes[i]] ?? nodes[i]) : nodes[i], x, y - r - 7);
      }
    }
  }
  function loop(t) { draw(t); raf = requestAnimationFrame(loop); }
  function start() { cancelAnimationFrame(raf); if (still) draw(0); else raf = requestAnimationFrame(loop); }
  function pick(ev) {
    const r = canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top, now = performance.now(); let best = -1, bd = 1e9;
    for (let i = 0; i < N; i++) { const d = Math.hypot(X(i, now) - mx, Y(i, now) - my); if (d < R(i) + 9 && d < bd) { best = i; bd = d; } }
    return best;
  }
  canvas.addEventListener('pointermove', (ev) => { const p = pick(ev); if (p !== hover) { hover = p; canvas.classList.toggle('is-pointer', p >= 0); if (still) draw(0); } });
  canvas.addEventListener('pointerleave', () => { hover = -1; canvas.classList.remove('is-pointer'); if (still) draw(0); });
  canvas.addEventListener('click', (ev) => { const p = pick(ev); if (p >= 0) { sel = p; onSelect?.(nodes[p], canvas); if (still) draw(0); } });
  canvas.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') hover = (hover + 1 + N) % N;
    else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') hover = (hover - 1 + N) % N;
    else if (ev.key === 'Enter' && hover >= 0) { sel = hover; onSelect?.(nodes[hover], canvas); }
    else return;
    ev.preventDefault(); if (hover >= 0) say.textContent = `${names[nodes[hover]] ?? nodes[hover]}. Press Enter for details.`; if (still) draw(0);
  });
  const ro = new ResizeObserver(() => { resize(); if (still) draw(0); }); ro.observe(box);
  const io = new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible && !document.hidden) start(); else cancelAnimationFrame(raf); }); io.observe(box);
  const onVis = () => { if (!document.hidden && visible) start(); else cancelAnimationFrame(raf); };
  document.addEventListener('visibilitychange', onVis);
  resize(); start();
  const nm = (i) => names[nodes[i]] ?? nodes[i];
  const friendly = [...E].sort((a, b) => b.tone - a.tone)[0], hostile = [...E].sort((a, b) => a.tone - b.tone)[0];
  canvas.setAttribute('aria-label', `Network of ${N} countries. Friendliest pair: ${nm(friendly.a)} and ${nm(friendly.b)}. Most hostile pair: ${nm(hostile.a)} and ${nm(hostile.b)}. Use the arrow keys to move between countries and Enter for details.`);
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); } };
}
