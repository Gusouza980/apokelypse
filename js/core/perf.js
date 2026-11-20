/* ============ perf.js — medição de quadro (só com ?dev) ============
 * Acumula tempos (ms) e contagens por quadro num anel de 180 quadros.
 * G.Perf.summary() devolve mediana e p95 por chave, a contagem de operações e os
 * quadros lentos (>33 ms). Fora de ?dev tudo é no-op e nada é guardado.
 * Não afeta gameplay.
 */
G.Perf = (() => {
  const ON = /\bdev\b/.test(location.search);
  const RING = 180;
  let cur = {}, curCount = {};
  let ring = [];
  let slow = 0, total = 0;

  function on() { return ON; }

  function time(name, fn) {
    if (!ON) return fn();
    const t0 = performance.now();
    try { return fn(); }
    finally { cur[name] = (cur[name] || 0) + (performance.now() - t0); }
  }

  function add(name, ms) {
    if (!ON) return;
    cur[name] = (cur[name] || 0) + (ms || 0);
  }

  function count(name, n) {
    if (!ON) return;
    curCount[name] = (curCount[name] || 0) + (n == null ? 1 : n);
  }

  /** Fecha o quadro. `frameMs` (opcional) é o tempo real entre quadros, para contar os lentos. */
  function endFrame(frameMs) {
    if (!ON) return;
    if (frameMs > 0) cur.frame = frameMs;          // tempo real entre quadros (inclui o que a GPU/compositor gasta)
    ring.push({ t: cur, c: curCount });
    if (ring.length > RING) ring.shift();
    cur = {}; curCount = {};
    if (frameMs > 0) { total++; if (frameMs > 33) slow++; }
  }

  function reset() { ring = []; cur = {}; curCount = {}; slow = 0; total = 0; }

  function median(list) { return list.length ? list[Math.floor((list.length - 1) / 2)] : 0; }
  function r2(n) { return Math.round(n * 100) / 100; }

  function summary() {
    if (!ON) return { frames: 0, off: true };
    if (!ring.length) return { frames: 0 };
    const n = ring.length;
    const tk = new Set(), ck = new Set();
    for (const f of ring) { for (const k in f.t) tk.add(k); for (const k in f.c) ck.add(k); }
    const med = {}, p95 = {}, ops = {};
    for (const k of tk) {
      const v = ring.map(f => f.t[k] || 0).sort((a, b) => a - b);
      med[k] = r2(median(v));
      p95[k] = r2(v[Math.floor(0.95 * (n - 1))]);
    }
    for (const k of ck) {
      const v = ring.map(f => f.c[k] || 0).sort((a, b) => a - b);
      ops[k] = Math.round(median(v));
    }
    return { frames: n, med, p95, ops, slow, slowPct: total ? r2(100 * slow / total) : 0 };
  }

  return { on, time, add, count, endFrame, reset, summary };
})();
