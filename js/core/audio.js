/* ============ audio.js — sintetizador, secuenciador y efectos de sonido ============
 * Todo el sonido se genera en el momento con Web Audio: no hay ficheros.
 *
 *   G.Audio.music('village')   cambia de tema con fundido (ver data/music.js)
 *   G.Audio.sfx('coin')        efecto de sonido (con límite de repetición)
 *   G.Audio.setVolume('music' | 'sfx', 0..1) · toggleMute()
 *
 * Los navegadores no dejan sonar nada hasta el primer clic o tecla, así que
 * el contexto se crea entonces y arranca la música que estuviera pedida.
 * El volumen se guarda en localStorage (es del navegador, no de la cuenta).
 */
G.Audio = (() => {
  const KEY = 'ps.audio';
  let ctx = null, master, outNode, musicBus, sfxBus, reverb, wet;
  let settings = { music: 0.55, sfx: 0.7, muted: false };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* nada */ }
  let noiseBuf = null;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* nada */ } }

  // ---------------- arranque ----------------

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -14; master.ratio.value = 4;
    const out = outNode = ctx.createGain(); out.gain.value = 0.9;
    master.connect(out).connect(ctx.destination);

    musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master);

    // Reverb: respuesta al impulso generada (ruido que se apaga en 1,8 s).
    // Se rellena un momento después, a trozos: hacerlo de golpe bloqueaba la
    // carga de la página (~75 ms). Hasta entonces la música suena sin eco.
    reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    let ch = 0;
    const fill = () => {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) { const g = 1 - i / len; d[i] = (Math.random() * 2 - 1) * g * g * Math.sqrt(g); }
      if (++ch < 2) setTimeout(fill, 30); else reverb.buffer = ir;
    };
    setTimeout(fill, 300);
    wet = ctx.createGain(); wet.gain.value = 0.3;
    reverb.connect(wet).connect(musicBus);
    // Pausa el contexto con la pestaña oculta (el planificador y las camas no tienen por qué seguir) y lo reanuda al volver.
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); }
      else if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    });

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    applyVolumes();
    return true;
  }

  function unlock() {
    if (!init()) return;
    // 'suspended' o 'interrupted' (iPhone al volver de otra app): se reanuda.
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (wanted && !current) startSong(wanted);
  }
  // En móvil, tocar la pantalla (pointerdown) no cuenta como gesto para el
  // sonido: sí levantar el dedo (pointerup / touchend). Se escuchan todos.
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(ev, unlock, { capture: true });

  function applyVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    musicBus.gain.setTargetAtTime(settings.muted ? 0 : settings.music * 0.7, t, 0.05);
    // Los efectos se generan bajitos: ×2,4 los pone a la par de la música (medido).
    sfxBus.gain.setTargetAtTime(settings.muted ? 0 : settings.sfx * 2.4, t, 0.05);
  }

  function setVolume(which, v) { settings[which] = G.U.clamp(v, 0, 1); save(); applyVolumes(); }
  function toggleMute() { settings.muted = !settings.muted; save(); applyVolumes(); return settings.muted; }

  // ---------------- piezas básicas ----------------

  const midiFreq = m => 440 * Math.pow(2, (m - 69) / 12);

  // Nodos que ya sonaron: se desconectan cuando ctx.currentTime pasa de `at`.
  const trash = [];
  function bye(node, at) { if (node) trash.push(node, at); }
  function reap() {
    if (!ctx) return;
    const now = ctx.currentTime;
    let w = 0;
    for (let i = 0; i < trash.length; i += 2) {
      const node = trash[i], at = trash[i + 1];
      if (at <= now) { try { node.disconnect(); } catch (e) { /* ya cortado */ } }
      else { trash[w] = node; trash[w + 1] = at; w += 2; }
    }
    trash.length = w;
  }

  function osc(type, f, t, end, dest) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t);
    o.connect(dest); o.start(t); o.stop(end + 0.05);
    bye(o, end + 0.1);
    return o;
  }

  function gainEnv(dest, t, a, peak, dur, rel, sus = 0.7) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, Math.max(0.02, dur * 0.4));
    g.gain.setTargetAtTime(0.0001, t + dur, rel / 3);
    g.connect(dest);
    return g;
  }

  function noise(t, dur, dest) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    bye(s, t + dur + 0.1);
    return s;
  }

  function filt(type, f, q, dest) {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    b.connect(dest);
    return b;
  }

  function send(node, amount, until) {
    const s = ctx.createGain(); s.gain.value = amount;
    node.connect(s).connect(reverb);
    bye(s, until);
  }

  // ---------------- instrumentos ----------------

  const INST = {
    flute(t, f, d, v, bus) {
      const lp = filt('lowpass', 3600, 0.5, bus);
      const g = gainEnv(lp, t, 0.045, 0.2 * v, d, 0.14, 0.82);
      send(g, 0.35, t + d + 1.2);
      bye(lp, t + d + 1.2);
      const o1 = osc('triangle', f, t, t + d + 0.3, g);
      const g2 = ctx.createGain(); g2.gain.value = 0.18; g2.connect(g);
      const o2 = osc('sine', f * 2, t, t + d + 0.3, g2);
      // Vibrato que entra poco a poco, como un flautista.
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.3;
      const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.35, d));
      lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      lfo.start(t); lfo.stop(t + d + 0.35);
      bye(lfo, t + d + 0.4);
      // Soplo al atacar la nota.
      const bp = filt('bandpass', f * 2.2, 2, g);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      ng.connect(bp); noise(t, 0.09, ng);
    },
    bell(t, f, d, v, bus) {
      const g = ctx.createGain(); g.connect(bus); send(g, 0.3, t + 1.2);
      bye(g, t + 1.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22 * v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + Math.min(d, 0.45) + 0.45);
      osc('sine', f, t, t + 1, g);
      const g2 = ctx.createGain(); g2.connect(g);
      g2.gain.setValueAtTime(0.35, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc('sine', f * 4, t, t + 0.12, g2);
    },
    pluck(t, f, d, v, bus) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
      lp.frequency.setValueAtTime(3200, t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.8), t + 0.22);
      const g = ctx.createGain(); g.connect(bus); send(g, 0.2, t + 1.2);
      bye(g, t + 1.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * v, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0008, t + Math.min(d, 0.35) + 0.25);
      lp.connect(g);
      osc('sawtooth', f, t, t + 0.7, lp);
    },
    bass(t, f, d, v, bus) {
      const lp = filt('lowpass', 900, 0.7, bus);
      bye(lp, t + d + 1.2);
      const g = gainEnv(lp, t, 0.008, 0.34 * v, d * 0.9, 0.08, 0.65);
      osc('triangle', f, t, t + d + 0.2, g);
      const g2 = ctx.createGain(); g2.gain.value = 0.25; g2.connect(g);
      osc('square', f, t, t + d + 0.2, g2);
    },
    pad(t, f, d, v, bus) {
      const lp = filt('lowpass', 1100, 0.6, bus);
      const g = gainEnv(lp, t, 0.35, 0.05 * v, d, 0.7, 0.9);
      send(g, 0.5, t + d + 1.5);
      bye(lp, t + d + 1.5);
      osc('sawtooth', f * 1.004, t, t + d + 1, g);
      osc('sawtooth', f * 0.996, t, t + d + 1, g);
    },
    lead(t, f, d, v, bus) {
      const lp = filt('lowpass', 2600, 1, bus);
      const g = gainEnv(lp, t, 0.01, 0.075 * v, d, 0.08, 0.75);
      send(g, 0.2, t + d + 1.2);
      bye(lp, t + d + 1.2);
      const o1 = osc('square', f, t, t + d + 0.2, g);
      const o2 = osc('square', f * 1.006, t, t + d + 0.2, g);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 6;
      const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(f * 0.008, t + 0.2);
      lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      lfo.start(t); lfo.stop(t + d + 0.25);
      bye(lfo, t + d + 0.3); bye(lg, t + d + 0.3);
    },
    kick(t, v, bus) {
      const g = ctx.createGain(); g.connect(bus);
      bye(g, t + 0.4);
      g.gain.setValueAtTime(0.55 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      const o = osc('sine', 150, t, t + 0.25, g);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    },
    snare(t, v, bus) {
      const hp = filt('highpass', 1300, 0.7, bus);
      const g = ctx.createGain(); g.connect(hp); send(g, 0.15, t + 0.4);
      bye(hp, t + 0.4);
      g.gain.setValueAtTime(0.22 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      noise(t, 0.15, g);
      const g2 = ctx.createGain(); g2.connect(bus);
      bye(g2, t + 0.4);
      g2.gain.setValueAtTime(0.12 * v, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc('triangle', 190, t, t + 0.1, g2);
    },
    hat(t, v, bus) {
      const hp = filt('highpass', 7500, 0.7, bus);
      bye(hp, t + 0.2);
      const g = ctx.createGain(); g.connect(hp);
      g.gain.setValueAtTime(0.08 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      noise(t, 0.05, g);
    },
    shaker(t, v, bus) {
      const bp = filt('bandpass', 5200, 1.2, bus);
      bye(bp, t + 0.3);
      const g = ctx.createGain(); g.connect(bp);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.07 * v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      noise(t, 0.08, g);
    }
  };

  // ---------------- secuenciador ----------------

  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midiOf(name) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    if (!m) return null;
    return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  /** Acorde "F", "Dm", "C/E", "F#m"... -> { root (0-11), minor, bass (0-11) } */
  function parseChord(c) {
    const m = /^([A-G])(#|b)?(m?)(?:\/([A-G])(#|b)?)?$/.exec(c);
    const pc = (l, a) => (NOTE[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12) % 12;
    const root = pc(m[1], m[2]);
    return { root, minor: m[3] === 'm', bass: m[4] ? pc(m[4], m[5]) : root };
  }

  /**
   * Compila una canción de data/music.js a una lista de eventos por paso
   * (semicorchea). Melodías: "A4:4 C5:2 -:2" (nota:duración en semicorcheas).
   * Bajo y arpegios salen de los acordes con patrones de 16 caracteres.
   */
  function compile(song) {
    const bars = song.bars || song.chords.length;
    const steps = bars * 16;
    const ev = Array.from({ length: steps }, () => []);

    for (const tr of song.melody || []) {
      tr.bars.forEach((bar, bi) => {
        let s = 0;
        for (const tok of bar.trim().split(/\s+/)) {
          const [n, len] = tok.split(':');
          const L = +len || 1;
          if (n !== '-') {
            const midi = midiOf(n) + (tr.shift || 0);
            ev[(bi * 16 + s) % steps].push({ inst: tr.inst, f: midiFreq(midi), len: L, v: tr.vel || 1 });
          }
          s += L;
        }
      });
    }

    const chords = song.chords.map(parseChord);
    const chordTone = (ch, i, base) => {
      const third = ch.minor ? 3 : 4;
      const iv = [0, third, 7, 12, 12 + third, 19][i] || 0;
      return base + ch.root + iv;
    };
    for (let b = 0; b < bars; b++) {
      const ch = chords[b % chords.length];
      for (const tr of song.parts || []) {
        const pat = tr.pattern;
        const base = 12 * (tr.octave + 1);
        for (let s = 0; s < 16; s++) {
          const c = pat[s];
          if (!c || c === '.' || c === '-') continue;
          let len = 1;
          while (s + len < 16 && pat[s + len] === '-') len++;
          let midi;
          if (c === 'R') midi = base + (tr.useBass ? ch.bass : ch.root);
          else if (c === 'F') midi = base + ch.root + 7;
          else if (c === 'O') midi = base + ch.root + 12;
          else if (c === 'T') midi = base + ch.root + (ch.minor ? 3 : 4);
          else if (c === 'C') {           // acorde entero (pad)
            for (let i = 0; i < 3; i++) ev[b * 16 + s].push({ inst: tr.inst, f: midiFreq(chordTone(ch, i, base)), len, v: tr.vel || 1 });
            continue;
          } else midi = chordTone(ch, +c, base);
          ev[b * 16 + s].push({ inst: tr.inst, f: midiFreq(midi), len, v: tr.vel || 1 });
        }
      }
      for (const [inst, pat] of Object.entries(song.drums || {})) {
        for (let s = 0; s < 16; s++) {
          const c = pat[s];
          if (c && c !== '.') ev[b * 16 + s].push({ inst, drum: true, v: c === 'X' ? 1 : c === 'x' ? 0.75 : 0.45 });
        }
      }
    }
    return { steps, ev, bpm: song.bpm, swing: song.swing || 0 };
  }

  let wanted = null, current = null;
  const compiled = {};

  function startSong(name) {
    if (!ctx || !G.MUSIC[name]) return;
    const song = compiled[name] || (compiled[name] = compile(G.MUSIC[name]));
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8);
    bus.connect(musicBus);
    current = { name, song, bus, step: 0, next: ctx.currentTime + 0.1 };
  }

  function stopCurrent() {
    if (!current) return;
    const b = current.bus;
    b.gain.cancelScheduledValues(ctx.currentTime);
    b.gain.setValueAtTime(b.gain.value, ctx.currentTime);
    b.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
    setTimeout(() => b.disconnect(), 900);
    current = null;
  }

  /** Cambia de tema (con fundido). null = silencio. */
  function music(name) {
    if (wanted === name) return;
    wanted = name;
    if (!ctx) return;                    // arrancará al primer clic
    stopCurrent();
    if (name) startSong(name);
  }

  // Planificador: programa con 150 ms de antelación.
  setInterval(() => {
    reap();
    if (!ctx || !current || ctx.state !== 'running') return;
    const c = current, sd = 60 / c.song.bpm / 4;
    if (!(sd > 0) || !isFinite(sd)) { stopCurrent(); return; }
    // Si el planificador se quedó atrás (timer frenado en segundo plano, tirón de CPU), se salta
    // en vez de programar de golpe decenas de pasos en el pasado (ráfaga de cientos de nodos).
    if (c.next < ctx.currentTime - 0.3) c.next = ctx.currentTime + 0.05;
    // Sin música audible no se sintetiza nada (el volumen sólo bajaba la ganancia, pero los nodos se creaban igual).
    if (settings.muted || settings.music <= 0) { c.next = Math.max(c.next, ctx.currentTime + 0.05); return; }
    let steps = 0;
    while (c.next < ctx.currentTime + 0.15) {
      if (++steps > 64) break;
      const i = c.step % c.song.steps;
      // Swing: retrasa las corcheas a contratiempo.
      const t = c.next + (i % 4 === 2 ? c.song.swing * sd : 0);
      for (const e of c.song.ev[i]) {
        if (e.drum) INST[e.inst](t, e.v, c.bus);
        else INST[e.inst](t, e.f, e.len * sd, e.v, c.bus);
      }
      c.next += sd;
      c.step++;
    }
  }, 25);

  // ---------------- efectos de sonido ----------------

  const last = {};
  let xpCombo = 0, xpT = 0, voices = 0;

  const SHOT_PITCH = {
    fire: 520, water: 700, electric: 1100, psychic: 800, grass: 640, ice: 900, poison: 400,
    ghost: 350, dragon: 300, fairy: 1200, normal: 600, fighting: 450, rock: 260, ground: 240,
    steel: 750, bug: 980, dark: 330, flying: 820
  };

  function tone(type, f0, f1, dur, vol, at = 0, bus = sfxBus) {
    const t = ctx.currentTime + at;
    const g = ctx.createGain(); g.connect(bus);
    bye(g, t + dur + 0.15);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    const o = osc(type, f0, t, t + dur, g);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  }

  function hiss(dur, vol, type, f0, f1, at = 0, q = 1) {
    const t = ctx.currentTime + at;
    const b = ctx.createBiquadFilter(); b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); b.connect(g); g.connect(sfxBus);
    bye(g, t + dur + 0.15); bye(b, t + dur + 0.15);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    noise(t, dur, b);
  }

  function arp(type, freqs, gap, dur, vol) { freqs.forEach((f, i) => tone(type, f, f, dur, vol, i * gap)); }

  /** Pancada de metal: parciais não harmônicos que se apagam em tempos diferentes. */
  function clank(f, dur, vol, at = 0) {
    const t = ctx.currentTime + at;
    [1, 2.76, 5.4, 8.93].forEach((r, i) => {
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t + dur + 0.2);
      g.gain.setValueAtTime(vol / (1 + i * 0.9), t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur / (1 + i * 0.55));
      osc('sine', f * r, t, t + dur, g);
    });
  }

  const SFX = {
    hover:   () => tone('square', 1400, 1400, 0.025, 0.025),
    click:   () => { tone('square', 660, 990, 0.05, 0.06); },
    back:    () => tone('square', 880, 520, 0.07, 0.05),
    confirm: () => arp('triangle', [784, 988, 1319], 0.05, 0.12, 0.09),
    select:  () => tone('square', 990, 1180, 0.04, 0.045),
    error:   () => arp('square', [330, 262], 0.08, 0.09, 0.05),
    shot(o) {
      const f = SHOT_PITCH[o.type] || 600;
      if (o.kind === 'melee') hiss(0.12, 0.13, 'bandpass', 600, 2800, 0, 1.4);
      else if (o.kind === 'beam') { tone('sawtooth', f * 0.6, f * 0.35, 0.3, 0.05); hiss(0.25, 0.04, 'bandpass', f * 2, f, 0, 3); }
      else if (o.kind === 'nova') { hiss(0.2, 0.1, 'lowpass', 2400, 300); tone('sine', 140, 60, 0.16, 0.12); }
      else if (o.kind === 'aura') { tone('sine', f * 0.5, f * 0.55, 0.25, 0.04); tone('sine', f * 0.75, f * 0.8, 0.25, 0.03); }
      else if (o.kind === 'buff') arp('sine', [f, f * 1.25, f * 1.5], 0.05, 0.12, 0.05);
      else if (o.kind === 'orbit') tone('triangle', f, f * 1.5, 0.15, 0.04);
      else { tone('triangle', f * 1.5, f * 0.5, 0.09, 0.05); if (o.type === 'fire' || o.type === 'electric') hiss(0.06, 0.03, 'highpass', 3000); }
    },
    hit:     () => tone('triangle', 230, 90, 0.045, 0.045),
    faint:   () => tone('sine', 720, 240, 0.08, 0.04),
    bossDown() { hiss(0.7, 0.18, 'lowpass', 1500, 100); arp('triangle', [262, 330, 392, 523], 0.09, 0.4, 0.08); },
    xp() {
      const now = ctx.currentTime;
      xpCombo = now - xpT < 0.45 ? Math.min(xpCombo + 1, 24) : 0; xpT = now;
      tone('sine', 880 * Math.pow(2, xpCombo / 12), 0, 0.06, 0.035);
    },
    coin:    () => { tone('square', 1320, 1320, 0.05, 0.035); tone('square', 1760, 1760, 0.14, 0.035, 0.05); },
    heal:    () => arp('triangle', [523, 659, 784, 1047], 0.06, 0.18, 0.06),
    levelup: () => { arp('square', [523, 659, 784, 1047], 0.07, 0.14, 0.05); arp('triangle', [1047, 1319, 1568], 0.07, 0.3, 0.05); },
    evolve:  () => { arp('square', [392, 523, 659, 784, 988, 1175, 1568], 0.09, 0.22, 0.055); arp('triangle', [784, 988, 1319, 1760], 0.1, 0.4, 0.045); hiss(0.55, 0.08, 'bandpass', 900, 2800, 0, 1.2); },
    hurt:    () => { tone('square', 150, 70, 0.14, 0.06); hiss(0.1, 0.06, 'lowpass', 900); },
    boss:    () => { [82, 123, 165].forEach(f => tone('sawtooth', f, f * 0.98, 1.3, 0.05)); INST.kick(ctx.currentTime, 1, sfxBus); },
    surge:   () => hiss(0.7, 0.12, 'lowpass', 500, 120),
    shiny:   () => [2093, 2637, 3136, 2349, 3520, 4186].forEach((f, i) => INST.bell(ctx.currentTime + i * 0.07, f, 0.3, 0.8, sfxBus)),
    shinyGet() { SFX.shiny(); arp('square', [784, 988, 1175, 1568], 0.1, 0.35, 0.05); },
    break:   () => { hiss(0.16, 0.12, 'lowpass', 1100, 200); tone('triangle', 140, 60, 0.12, 0.08); },
    chest:   () => { SFX.break(); arp('square', [1047, 1319, 1568, 2093], 0.06, 0.12, 0.04); },
    grass:   () => hiss(0.06, 0.03, 'highpass', 2600),
    ball:    () => { tone('triangle', 220, 70, 0.12, 0.12); hiss(0.08, 0.06, 'lowpass', 800); },
    shake:   () => tone('square', 420, 380, 0.04, 0.05),
    burst(o) {
      hiss(0.5, 0.14, 'bandpass', 400, 4000, 0, 0.8);
      const r = (o && o.rarity) || 1;
      const chord = [[523, 659, 784], [587, 740, 880], [659, 831, 988], [698, 880, 1047], [784, 988, 1175, 1568]][r - 1];
      chord.forEach(f => tone('triangle', f, f, 0.6 + r * 0.15, 0.04));
    },
    reveal(o) { INST.bell(ctx.currentTime, [523, 659, 784, 988, 1319][((o && o.rarity) || 1) - 1], 0.3, 0.8, sfxBus); },
    rift:    () => { [196, 233, 277, 330].forEach((f, i) => INST.pad(ctx.currentTime + i * 0.08, f, 1.4, 1.2, sfxBus)); hiss(0.9, 0.08, 'bandpass', 900, 300); },
    legend:  () => { arp('square', [523, 659, 784, 1047, 1319, 1568], 0.08, 0.3, 0.05); SFX.shiny(); },
    gameover: () => arp('triangle', [523, 440, 349, 262], 0.2, 0.35, 0.08),
    biome:   () => [392, 494, 587, 784].forEach(f => INST.pad(ctx.currentTime, f, 1.2, 1.4, sfxBus)),
    // La Sentencia de Arceus (systems/judgment.js).
    quake:   () => { hiss(2.4, 0.18, 'lowpass', 320, 50); tone('sine', 52, 30, 2.2, 0.22); },
    toll() {
      const t = ctx.currentTime;
      [110, 165, 220, 330].forEach((f, i) => INST.bell(t, f, 1.4, 1.5 - i * 0.3, sfxBus));
      INST.pad(t, 55, 2.4, 2.6, sfxBus); INST.pad(t, 82.4, 2.4, 2, sfxBus);
      tone('sine', 55, 52, 2.4, 0.16);
    },
    descend() {
      hiss(2.4, 0.07, 'bandpass', 300, 3200, 0, 0.7);
      [262, 330, 392, 523, 659].forEach((f, i) => INST.pad(ctx.currentTime + i * 0.3, f, 2.2, 1.6, sfxBus));
    },
    land() {
      hiss(1.6, 0.32, 'lowpass', 2400, 50); tone('sine', 95, 26, 1.4, 0.36);
      INST.kick(ctx.currentTime, 1.6, sfxBus); INST.kick(ctx.currentTime + 0.12, 1.1, sfxBus);
      arp('square', [523, 659, 784, 1047, 1319], 0.07, 0.6, 0.045);
    },
    thunder: () => hiss(0.25, 0.2, 'lowpass', 700, 50),
    roar() {
      tone('sawtooth', 90, 40, 0.9, 0.18);
      hiss(0.9, 0.12, 'bandpass', 380, 800);
      INST.kick(ctx.currentTime, 1.2, sfxBus);
    },
    shimmer: () => tone('sine', 740, 740, 0.35, 0.04),
    whoosh:  () => hiss(0.55, 0.14, 'bandpass', 200, 1200),
    pulse:   () => [523, 659, 784].forEach(f => tone('sine', f, f, 0.5, 0.06)),
    judge:   () => { tone('sine', 1760, 700, 0.45, 0.04); hiss(0.35, 0.07, 'highpass', 1800, 6000); tone('triangle', 120, 50, 0.3, 0.1); },
    // Laboratório da Ilha Nova (entrada do Mewtwo, systems/lab-fx.js).
    labBlip(o) {
      const i = (o && o.i) | 0;
      tone('square', 880 + i * 55, 880 + i * 55, 0.03, 0.03);
      tone('sine', 150, 90, 0.09, 0.07);
      hiss(0.05, 0.03, 'highpass', 4200);
    },
    // Santuário das Correntes (entrada do Lugia, systems/sea-fx.js).
    seaCrash(o) {
      const k = (o && o.k) || 1;
      hiss(0.9, 0.16 * k, 'lowpass', 1500, 120, 0, 0.8);
      hiss(0.5, 0.1 * k, 'bandpass', 900, 300, 0.05, 0.9);
      tone('sine', 72, 36, 0.5, 0.22 * k);
      hiss(1.2, 0.05 * k, 'highpass', 3000, 900, 0.25);
    },
    seaHush() { tone('sine', 58, 38, 1.4, 0.06); hiss(0.8, 0.05, 'lowpass', 500, 60); },
    deepPing() { tone('sine', 92, 90, 2.6, 0.05); tone('sine', 138, 135, 2.2, 0.025, 0.05); },
    seaRing() { tone('sine', 330, 495, 1.4, 0.03); tone('sine', 495, 742, 1.6, 0.02, 0.2); hiss(1.4, 0.04, 'bandpass', 600, 2400, 0, 2); },
    thunderFar() { hiss(2.6, 0.2, 'lowpass', 420, 40, 0.9); tone('sine', 46, 28, 2.2, 0.2, 1.0); hiss(1.8, 0.12, 'lowpass', 260, 35, 1.6); },
    whirl() { hiss(2.8, 0.12, 'bandpass', 260, 900, 0, 1.4); tone('sine', 64, 110, 2.8, 0.08); },
    lugiaRise() { hiss(2.8, 0.14, 'highpass', 900, 3600, 0, 0.6); hiss(2.4, 0.1, 'lowpass', 500, 200); tone('sine', 70, 92, 2.4, 0.1); },
    drip() { const f = 1400 + Math.random() * 800; tone('sine', f, f * 0.55, 0.07, 0.03); },
    lugiaWing(o) {
      const k = (o && o.k) || 1;
      hiss(1.0, 0.2 * k, 'bandpass', 180, 900, 0, 0.7);
      hiss(1.2, 0.12 * k, 'lowpass', 700, 90);
      tone('sine', 90, 45, 0.8, 0.2 * k);
    },
    lugiaCall(o) {
      const k = (o && o.k) || 1;
      tone('sine', 196, 164, 2.4, 0.1 * k);
      tone('sine', 392, 330, 2.4, 0.05 * k, 0.03);
      tone('triangle', 98, 82, 2.6, 0.09 * k);
      tone('sine', 294, 247, 2.2, 0.04 * k, 0.08);
      hiss(2.0, 0.05 * k, 'bandpass', 500, 1200, 0, 2);
      tone('sine', 196, 164, 1.6, 0.04 * k, 0.6);
      tone('sine', 196, 164, 1.2, 0.02 * k, 1.2);
    },
    runeChime(o) {
      const i = (o && o.i) | 0;
      const f = [523, 587, 659, 784, 880][i % 5] * (i >= 5 ? 2 : 1);
      tone('sine', f, f, 0.9, 0.045);
      tone('sine', f * 2, f * 2, 0.5, 0.015, 0.01);
    },

    // Observatório da Estratosfera (entrada de Rayquaza vs. Deoxys, systems/sky-fx.js e sky-fx2.js).
    radarOn() { arp('square', [330, 440, 660], 0.07, 0.1, 0.03); tone('sine', 110, 220, 0.7, 0.06); hiss(0.6, 0.03, 'highpass', 3000, 6000); },
    radarPing(o) {
      const k = (o && o.k) || 1;
      tone('sine', 1480, 1470, 0.55, 0.05 * k); tone('sine', 1480, 1470, 0.5, 0.025 * k, 0.2); tone('sine', 740, 735, 0.7, 0.02 * k, 0.02);
      hiss(0.05, 0.03, 'highpass', 5000);
    },
    radarBeep(o) {
      const i = (o && o.i) | 0, f = [988, 740, 494][i % 3];
      tone('square', f, f, 0.2, 0.05); tone('sine', f / 2, f / 2, 0.3, 0.07);
      tone('sine', 62 - i * 8, 50 - i * 6, 0.35, 0.1);
    },
    lightsFlicker() {
      for (let i = 0; i < 7; i++) { tone('sawtooth', 130 - i * 6, 80, 0.045, 0.045, i * 0.085 + (i % 2) * 0.02); hiss(0.04, 0.05, 'bandpass', 2500, 900, i * 0.085, 2); }
      tone('sine', 55, 40, 0.7, 0.07, 0.1);
    },
    dualSignal() {
      tone('sine', 300, 300, 1.2, 0.05); tone('sine', 307, 307, 1.2, 0.05);
      tone('triangle', 220, 990, 1.0, 0.045); tone('sine', 1980, 330, 1.0, 0.025, 0.1);
      hiss(1.0, 0.03, 'bandpass', 600, 3200, 0, 2);
    },
    beamRise() {
      tone('sine', 180, 920, 1.5, 0.05); tone('sine', 183, 930, 1.5, 0.04);
      hiss(1.5, 0.05, 'bandpass', 400, 4200, 0, 1.6);
      arp('sine', [1319, 1760, 2349, 3136], 0.12, 0.4, 0.02);
    },
    antennaStall() {
      tone('sawtooth', 170, 38, 1.0, 0.1); clank(210, 0.7, 0.07); tone('sine', 58, 34, 0.9, 0.16);
      hiss(0.7, 0.06, 'lowpass', 1200, 80);
    },
    lightsOut() {
      for (let i = 0; i < 12; i++) { tone('square', 900 - i * 52, 500 - i * 20, 0.05, 0.03, i * 0.118); tone('sine', 120 - i * 5, 90, 0.09, 0.04, i * 0.118); }
      tone('sine', 52, 30, 1.0, 0.14, 1.35);
    },
    formShift(o) {
      const f = (o && o.f) || 'normal';
      if (f === 'attack') { tone('sawtooth', 300, 900, 0.12, 0.05); hiss(0.12, 0.06, 'bandpass', 800, 3000, 0, 2); }
      else if (f === 'defense') { clank(520, 0.4, 0.05); tone('sine', 160, 120, 0.2, 0.06); }
      else if (f === 'speed') { tone('sine', 1100, 2600, 0.09, 0.05); hiss(0.1, 0.05, 'highpass', 3500, 8000); }
      else { tone('sine', 520, 390, 0.2, 0.045); tone('sine', 260, 195, 0.25, 0.035); }
    },
    foldAngle() { arp('square', [620, 470, 740, 560], 0.05, 0.05, 0.03); tone('sine', 150, 300, 0.4, 0.05); },
    deoxysBloom() {
      tone('sine', 392, 392, 1.0, 0.06); tone('sine', 395, 395, 1.0, 0.05); tone('sawtooth', 98, 110, 0.9, 0.04);
      hiss(0.9, 0.05, 'bandpass', 900, 2800, 0, 2.2);
      arp('sine', [1568, 2093, 2637, 3136], 0.08, 0.5, 0.018);
      tone('sine', 70, 45, 0.7, 0.12);
    },
    crystalPulse() {
      tone('sine', 880, 440, 0.9, 0.06); tone('sine', 1320, 660, 0.8, 0.03, 0.02);
      tone('sine', 64, 46, 0.55, 0.14); hiss(0.4, 0.03, 'bandpass', 2400, 900, 0, 3);
    },
    hopStep() { hiss(0.14, 0.09, 'highpass', 2500, 7000); tone('sine', 1500, 280, 0.12, 0.05); tone('sine', 400, 3200, 0.05, 0.03, 0.12); },
    skyDark() { tone('sine', 58, 40, 2.0, 0.09); hiss(1.8, 0.05, 'lowpass', 700, 80); },
    windRise() { hiss(3.2, 0.08, 'bandpass', 300, 1400, 0, 0.8); tone('sine', 70, 95, 3, 0.04); },
    rayDischarge() {
      hiss(0.3, 0.2, 'highpass', 3200, 900); tone('sawtooth', 2200, 180, 0.22, 0.06);
      hiss(2.0, 0.2, 'lowpass', 500, 40, 0.12); tone('sine', 62, 30, 1.6, 0.24, 0.1);
    },
    rayPass(o) {
      const k = (o && o.k) || 1;
      hiss(0.7, 0.14 * k, 'bandpass', 300, 1500, 0, 0.9); hiss(0.9, 0.12 * k, 'bandpass', 1500, 240, 0.55, 0.9);
      tone('sine', 120, 70, 1.3, 0.1 * k); tone('sawtooth', 90, 60, 1.2, 0.04 * k);
    },
    rayHover() { tone('sine', 82, 74, 1.7, 0.1); hiss(1.5, 0.06, 'lowpass', 700, 180); },
    rayDive() { hiss(0.75, 0.16, 'bandpass', 2600, 280, 0, 1.1); tone('sawtooth', 620, 110, 0.65, 0.05); tone('sine', 90, 45, 0.7, 0.12, 0.15); },
    deoxysDash() { tone('sine', 300, 3000, 0.1, 0.05); tone('sine', 3000, 220, 0.2, 0.045, 0.08); clank(1400, 0.2, 0.025, 0.1); hiss(0.2, 0.06, 'highpass', 3000, 9000); },
    radarWarp() { arp('square', [440, 554, 659, 880, 659, 554, 740, 988], 0.06, 0.05, 0.025); tone('sine', 220, 440, 0.6, 0.04); },
    shieldUp() { arp('triangle', [880, 1319, 1760], 0.045, 0.14, 0.05); hiss(0.3, 0.05, 'highpass', 3500, 8000); tone('sine', 180, 260, 0.25, 0.05); },
    shieldBreak() {
      hiss(0.5, 0.2, 'highpass', 3000, 700); clank(1250, 0.55, 0.09); clank(830, 0.5, 0.06, 0.03);
      tone('sine', 72, 38, 0.5, 0.2); arp('triangle', [2093, 1760, 1319, 988], 0.05, 0.3, 0.03, 0.05);
    },
    psyCharge() { tone('sine', 200, 1600, 0.85, 0.05); tone('triangle', 100, 800, 0.85, 0.04); hiss(0.85, 0.05, 'bandpass', 600, 4800, 0, 1.8); },
    psyBeam() { tone('sawtooth', 180, 162, 1.0, 0.08); tone('sine', 90, 80, 1.1, 0.14); hiss(1.0, 0.1, 'bandpass', 1300, 1300, 0, 3); hiss(0.3, 0.12, 'highpass', 2000, 800); },
    psyBolt() { tone('sawtooth', 700, 120, 0.3, 0.06); hiss(0.3, 0.1, 'bandpass', 2400, 600, 0, 2); tone('sine', 110, 60, 0.3, 0.1); },
    skyShock() {
      tone('sine', 66, 26, 1.1, 0.3); hiss(1.0, 0.22, 'lowpass', 1800, 60); hiss(0.4, 0.12, 'highpass', 2500, 600);
      clank(130, 0.7, 0.1); arp('sine', [1175, 1568, 2093], 0.06, 0.5, 0.02, 0.1);
    },
    rayRise() { hiss(1.6, 0.13, 'bandpass', 200, 2600, 0, 0.9); tone('sine', 120, 260, 1.4, 0.08); },
    formStorm() {
      for (let i = 0; i < 12; i++) tone('triangle', [660, 880, 523, 1047][i % 4] * (i > 7 ? 1.5 : 1), 0, 0.09, 0.035, i * 0.16);
      hiss(2.0, 0.04, 'highpass', 2000, 6000); tone('sine', 70, 90, 2.0, 0.07);
    },
    orbMeet() {
      tone('sine', 100, 1400, 0.6, 0.1); hiss(0.6, 0.14, 'bandpass', 500, 5000, 0, 1.2);
      tone('sine', 60, 24, 1.3, 0.34, 0.5); hiss(1.2, 0.26, 'lowpass', 2400, 60, 0.5);
    },
    hushBack() { tone('sine', 58, 38, 1.5, 0.06); hiss(1.2, 0.05, 'lowpass', 500, 90); },
    gustDown() { hiss(0.9, 0.15, 'lowpass', 900, 150); tone('sine', 80, 50, 0.8, 0.1); },
    rayRoar(o) {
      const k = (o && o.k) || 1;
      tone('sawtooth', 72, 54, 1.7, 0.09 * k); tone('square', 144, 92, 1.5, 0.04 * k); tone('sine', 36, 30, 1.8, 0.2 * k);
      hiss(1.6, 0.1 * k, 'bandpass', 420, 200, 0, 1.5); hiss(1.0, 0.05 * k, 'bandpass', 1800, 900, 0.05, 2.5);
      tone('sine', 216, 150, 1.3, 0.04 * k, 0.05);
    },
    violetExit() { tone('sine', 300, 1800, 1.3, 0.05); hiss(1.3, 0.06, 'highpass', 1500, 8000); arp('sine', [1319, 1760, 2349, 3136], 0.1, 0.4, 0.018); },
    psyPulse() { tone('sine', 150, 60, 0.7, 0.22); tone('triangle', 440, 880, 0.5, 0.05); hiss(0.5, 0.1, 'bandpass', 500, 3000, 0, 1.5); },
    raySlide() { hiss(0.8, 0.12, 'lowpass', 1400, 150); tone('sawtooth', 300, 90, 0.7, 0.05); },
    heavyHit() { hiss(0.5, 0.3, 'highpass', 4000, 600); tone('sine', 90, 30, 0.8, 0.35); clank(160, 0.7, 0.14); hiss(0.9, 0.2, 'lowpass', 2000, 60); tone('sawtooth', 900, 80, 0.3, 0.08); },
    rayFall() { hiss(1.4, 0.1, 'bandpass', 1500, 200, 0, 1); tone('sine', 200, 60, 1.4, 0.08); },
    seaRhythm() { hiss(1.4, 0.09, 'lowpass', 900, 150, 0, 0.7); tone('sine', 60, 45, 0.8, 0.1); },
    labShutdown() {
      hiss(0.6, 0.22, 'lowpass', 3200, 60);
      tone('sawtooth', 240, 28, 0.6, 0.12);
      tone('sine', 5200, 260, 0.2, 0.045);
      clank(92, 0.6, 0.13);
      tone('sine', 58, 38, 1.0, 0.24, 0.05);
    },
    labAlarm() {
      tone('sine', 72, 54, 1.0, 0.24);
      clank(190, 0.7, 0.08);
      tone('sawtooth', 112, 108, 0.55, 0.03);
      arp('square', [233, 233], 0.3, 0.1, 0.03);
    },
    labDoor() {
      clank(110, 0.5, 0.14);
      hiss(0.25, 0.14, 'lowpass', 900, 120);
      tone('sawtooth', 80, 240, 1.5, 0.05, 0.1);
      tone('square', 58, 46, 1.5, 0.04, 0.1);
      hiss(1.5, 0.13, 'bandpass', 260, 1300, 0.1, 2.6);
      hiss(0.9, 0.09, 'highpass', 3000, 6500, 0.2);
      clank(78, 0.8, 0.16, 1.55);
      hiss(0.4, 0.1, 'lowpass', 600, 80, 1.55);
    },
    labDrain(o) {
      const i = (o && o.i) | 0;
      tone('sawtooth', 700 - i * 12, 55, 0.34, 0.05);
      hiss(0.28, 0.05, 'bandpass', 2600, 200, 0, 1.2);
      tone('sine', 120, 50, 0.2, 0.09, 0.22);
    },
    labClink() { clank(420 + Math.random() * 1100, 0.2, 0.045); },
    psyHeart(o) {
      const k = (o && o.k) || 1;
      tone('sine', 54, 30, 0.5, 0.3 * k);
      hiss(0.4, 0.06 * k, 'lowpass', 220, 50);
      tone('sine', 46, 28, 0.4, 0.2 * k, 0.17);
    },
    psyHum() { tone('sine', 110, 117, 2.8, 0.05); tone('sine', 165, 160, 2.8, 0.03); },
    psyHand() {
      tone('sine', 180, 430, 0.9, 0.07);
      tone('sine', 183, 440, 0.9, 0.06);
      hiss(0.9, 0.07, 'bandpass', 500, 3200, 0, 1.2);
      clank(330, 0.3, 0.03);
    },
    psyPush() {
      hiss(1.0, 0.32, 'lowpass', 3600, 70);
      tone('sine', 150, 26, 1.1, 0.42);
      INST.kick(ctx.currentTime, 1.7, sfxBus);
      arp('sine', [1175, 1568, 2093, 2637], 0.05, 0.5, 0.028);
      for (let i = 0; i < 7; i++) clank(300 + Math.random() * 800, 0.3, 0.04, 0.05 + i * 0.07);
    },
    psyEyes() {
      tone('sine', 2200, 2700, 0.5, 0.04);
      hiss(0.5, 0.05, 'highpass', 3200, 8000);
      tone('sine', 70, 58, 1.3, 0.2);
      tone('sine', 140, 116, 1.3, 0.07);
    },
    psySwell() {
      tone('sawtooth', 55, 112, 3.2, 0.11);
      tone('sawtooth', 55.7, 113, 3.2, 0.1);
      tone('sine', 110, 340, 3.2, 0.06);
      hiss(3.2, 0.08, 'bandpass', 200, 2600, 0, 0.8);
    },
    psyWave() {
      hiss(1.8, 0.36, 'lowpass', 4200, 60);
      tone('sine', 92, 24, 1.9, 0.5);
      INST.kick(ctx.currentTime, 1.9, sfxBus);
      INST.kick(ctx.currentTime + 0.14, 1.3, sfxBus);
      arp('sine', [1568, 2093, 2637, 3136, 3951], 0.06, 0.8, 0.026);
      for (let i = 0; i < 10; i++) clank(260 + Math.random() * 700, 0.35, 0.04, 0.1 + i * 0.09);
    },
    glassRattle() {
      for (let i = 0; i < 16; i++) tone('triangle', 2300 + Math.random() * 2000, 0, 0.07, 0.022, i * 0.05 + Math.random() * 0.02);
      hiss(0.8, 0.04, 'bandpass', 3000, 5000, 0, 3);
    },
    labFall() {
      hiss(1.3, 0.5, 'lowpass', 2600, 50);
      tone('sine', 70, 21, 1.3, 0.58);
      INST.kick(ctx.currentTime, 2, sfxBus);
      clank(68, 1.3, 0.22);
      clank(139, 1.0, 0.16);
      clank(307, 0.7, 0.1);
      hiss(0.5, 0.25, 'bandpass', 900, 300, 0, 0.6);
      for (let i = 0; i < 9; i++) clank(380 + Math.random() * 900, 0.22, 0.04, 0.25 + Math.random() * 0.55);
    },
    pause:   () => arp('square', [784, 523], 0.06, 0.07, 0.04),
    buy:     () => { SFX.coin(); arp('triangle', [659, 784, 1047], 0.05, 0.12, 0.06); }
  };

  // Separación mínima entre repeticiones del mismo efecto (ms).
  const MIN_GAP = { labClink: 28, labBlip: 20, labDrain: 70, hit: 45, faint: 60, xp: 35, coin: 50, grass: 70, shot: 70, hover: 40, break: 60, judge: 80 };

  function sfx(name, opts) {
    if (!ctx || settings.muted || settings.sfx <= 0 || ctx.state !== 'running') return;
    const fn = SFX[name];
    if (!fn) return;
    const now = performance.now();
    const key = name === 'shot' && opts ? 'shot' + opts.kind : name;
    if (now - (last[key] || 0) < (MIN_GAP[name] || 0)) return;
    if (voices > 24) return;                    // tope de voces simultáneas
    if (trash.length > 2400) return;            // y de nodos vivos (~1200): un efecto pesado crea cientos
    last[key] = now;
    voices++; setTimeout(() => voices--, 150);
    try { fn(opts); } catch (e) { /* un efecto nunca debe romper el juego */ }
  }

  /** Para pruebas: mide pico y RMS de la salida durante `ms` milisegundos. */
  function debugMeter(ms = 2000) {
    if (!ctx) return Promise.resolve(null);
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    master.connect(an);
    const buf = new Float32Array(an.fftSize);
    let peak = 0, sum = 0, n = 0;
    return new Promise(res => {
      const t0 = performance.now();
      const id = setInterval(() => {
        an.getFloatTimeDomainData(buf);
        for (const v of buf) { const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; n++; }
        if (performance.now() - t0 > ms) {
          clearInterval(id); master.disconnect(an);
          res({ peak: +peak.toFixed(3), rms: +Math.sqrt(sum / n).toFixed(4) });
        }
      }, 40);
    });
  }

  /** Para grabar vídeos: la salida final como MediaStream (MediaRecorder). */
  /**
   * Para grabar vídeos: el sonido del juego como MediaStream.
   * @param solo  sólo a la grabación (deja de sonar por los altavoces)
   */
  function debugStream(solo = false) {
    if (!ctx) return null;
    const d = ctx.createMediaStreamDestination();
    outNode.connect(d);
    if (solo) { try { outNode.disconnect(ctx.destination); } catch (e) { /* ya estaba */ } }
    return d.stream;
  }

  // Cama da entrada do Mew: vento + nota cristalina. wind/chime < 0 corta.
  let mewAirNodes = null;
  function mewAirStop() {
    if (!mewAirNodes || !ctx) { mewAirNodes = null; return; }
    const n = mewAirNodes;
    mewAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.12);
      n.og.gain.setTargetAtTime(0.0001, t, 0.12);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.o.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.og.disconnect(); n.b.disconnect(); } catch (e3) { /* já solto */ }
    }, 600);
  }
  function mewAir(wind, chime, freq) {
    if (!ctx) return;
    if (wind < 0 || chime < 0) { mewAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { mewAirStop(); return; }
    if (!mewAirNodes) {
      if (wind <= 0.0004 && chime <= 0.0004) return;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 740;
      b.Q.value = 0.45;
      b.connect(g);
      g.connect(sfxBus);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      src.connect(b);
      src.start();
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq || 1760;
      const og = ctx.createGain();
      og.gain.value = 0.0001;
      o.connect(og);
      og.connect(sfxBus);
      o.start();
      mewAirNodes = { g, og, o, src, b };
    }
    const t = ctx.currentTime;
    mewAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.35);
    mewAirNodes.og.gain.setTargetAtTime(Math.max(0.0001, chime), t, 0.4);
    if (freq > 0) mewAirNodes.o.frequency.setTargetAtTime(freq, t, 0.45);
  }

  // Cama da entrada do Mewtwo: zumbido das máquinas (hum) + energia psíquica (psy). hum < 0 corta.
  let labNodes = null;
  function labAirStop() {
    if (!labNodes || !ctx) { labNodes = null; return; }
    const n = labNodes;
    labNodes = null;
    const t = ctx.currentTime;
    try {
      n.hg.gain.setTargetAtTime(0.0001, t, 0.1);
      n.pg.gain.setTargetAtTime(0.0001, t, 0.25);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      for (const o of n.srcs) { try { o.stop(); } catch (e2) { /* já parado */ } }
      for (const x of n.all) { try { x.disconnect(); } catch (e3) { /* já solto */ } }
    }, 900);
  }
  function labAir(hum, psy) {
    if (!ctx) return;
    if (hum < 0) { labAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { labAirStop(); return; }
    if (!labNodes) {
      if (hum <= 0.0004 && psy <= 0.0004) return;
      const srcs = [], all = [];
      const mkO = (type, f, dest) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(); srcs.push(o); all.push(o); return o; };
      const hg = ctx.createGain(); hg.gain.value = 0.0001; hg.connect(sfxBus); all.push(hg);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.connect(hg); all.push(lp);
      const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; ns.connect(lp); ns.start(); srcs.push(ns); all.push(ns);
      mkO('sine', 50, hg); mkO('triangle', 100.4, hg); mkO('sine', 150.7, hg);
      const pg = ctx.createGain(); pg.gain.value = 0.0001; pg.connect(sfxBus); all.push(pg);
      const pl = ctx.createBiquadFilter(); pl.type = 'lowpass'; pl.frequency.value = 300; pl.connect(pg); all.push(pl);
      mkO('sawtooth', 55, pl); mkO('sawtooth', 55.9, pl); mkO('sine', 165, pg);
      const lfo = mkO('sine', 0.9, ctx.createGain());
      const lg = ctx.createGain(); lg.gain.value = 0; all.push(lg);
      lfo.disconnect(); lfo.connect(lg); lg.connect(pg.gain);
      labNodes = { hg, pg, lg, srcs, all };
    }
    const t = ctx.currentTime;
    labNodes.hg.gain.setTargetAtTime(Math.max(0.0001, hum * 0.07), t, 0.2);
    labNodes.pg.gain.setTargetAtTime(Math.max(0.0001, psy * 0.07), t, 0.4);
    labNodes.lg.gain.setTargetAtTime(psy * 0.025, t, 0.4);
  }

  // Cama da entrada do Lugia: vento, mar, chuva e um ronco grave (drone). wind < 0 corta.
  let seaNodes = null;
  function seaAirStop() {
    if (!seaNodes || !ctx) { seaNodes = null; return; }
    const n = seaNodes;
    seaNodes = null;
    const t = ctx.currentTime;
    try {
      for (const g of n.gains) g.gain.setTargetAtTime(0.0001, t, 0.15);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      for (const o of n.srcs) { try { o.stop(); } catch (e2) { /* já parado */ } }
      for (const x of n.all) { try { x.disconnect(); } catch (e3) { /* já solto */ } }
    }, 900);
  }
  function seaAir(wind, swell, rain, drone, rate) {
    if (!ctx) return;
    if (wind < 0) { seaAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { seaAirStop(); return; }
    if (!seaNodes) {
      const srcs = [], all = [], gains = [];
      const mkN = (type, f, q) => {
        const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
        const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0.0001;
        ns.connect(b); b.connect(g); g.connect(sfxBus); ns.start();
        srcs.push(ns); all.push(ns, b, g); gains.push(g);
        return { b, g };
      };
      const wd = mkN('bandpass', 420, 0.6), sw = mkN('lowpass', 360, 0.7), rn = mkN('highpass', 3800, 0.5);
      const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.17;
      const lg = ctx.createGain(); lg.gain.value = 0;
      lfo.connect(lg); lg.connect(sw.g.gain); lfo.start(); srcs.push(lfo); all.push(lfo, lg);
      const dg = ctx.createGain(); dg.gain.value = 0.0001; dg.connect(sfxBus); all.push(dg); gains.push(dg);
      for (const [f, ty] of [[55, 'sine'], [82.5, 'sine'], [110.4, 'triangle']]) {
        const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f; o.connect(dg); o.start(); srcs.push(o); all.push(o);
      }
      seaNodes = { wd, sw, rn, dg, lfo, lg, srcs, all, gains };
    }
    const t = ctx.currentTime, n = seaNodes;
    n.wd.g.gain.setTargetAtTime(Math.max(0.0001, wind * 0.06), t, 0.25);
    n.wd.b.frequency.setTargetAtTime(380 + wind * 300, t, 0.4);
    n.sw.g.gain.setTargetAtTime(Math.max(0.0001, swell * 0.07), t, swell > 0.01 ? 0.12 : 0.04);
    n.lg.gain.setTargetAtTime(swell * 0.045, t, 0.2);
    n.lfo.frequency.setTargetAtTime(rate || 0.17, t, 0.5);
    n.rn.g.gain.setTargetAtTime(Math.max(0.0001, rain * 0.03), t, 0.4);
    n.dg.gain.setTargetAtTime(Math.max(0.0001, drone * 0.06), t, 0.6);
  }


  // Cama da entrada de Rayquaza vs. Deoxys: vento de altitude, zumbido eletrônico e um grave psíquico. wind < 0 corta.
  let skyNodes = null;
  function skyAirStop() {
    if (!skyNodes || !ctx) { skyNodes = null; return; }
    const n = skyNodes;
    skyNodes = null;
    const t = ctx.currentTime;
    try { for (const g of n.gains) g.gain.setTargetAtTime(0.0001, t, 0.15); } catch (e) { /* já cortado */ }
    setTimeout(() => {
      for (const o of n.srcs) { try { o.stop(); } catch (e2) { /* já parado */ } }
      for (const x of n.all) { try { x.disconnect(); } catch (e3) { /* já solto */ } }
    }, 900);
  }
  function skyAir(wind, hum, psy) {
    if (!ctx) return;
    if (wind < 0) { skyAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { skyAirStop(); return; }
    if (!skyNodes) {
      const srcs = [], all = [], gains = [];
      const wb = ctx.createBufferSource(); wb.buffer = noiseBuf; wb.loop = true;
      const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 520; wf.Q.value = 0.5;
      const wg = ctx.createGain(); wg.gain.value = 0.0001;
      wb.connect(wf); wf.connect(wg); wg.connect(sfxBus); wb.start(); srcs.push(wb); all.push(wb, wf, wg); gains.push(wg);
      const hg = ctx.createGain(); hg.gain.value = 0.0001; hg.connect(sfxBus); all.push(hg); gains.push(hg);
      const pg = ctx.createGain(); pg.gain.value = 0.0001; pg.connect(sfxBus); all.push(pg); gains.push(pg);
      const mkO = (type, f, dest) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(); srcs.push(o); all.push(o); return o; };
      mkO('sine', 110, hg); mkO('sine', 110.9, hg); mkO('triangle', 220.4, hg);
      const pl = ctx.createBiquadFilter(); pl.type = 'lowpass'; pl.frequency.value = 260; pl.connect(pg); all.push(pl);
      mkO('sawtooth', 55, pl); mkO('sawtooth', 55.7, pl); mkO('sine', 165.3, pg);
      const lfo = mkO('sine', 0.35, ctx.createGain());
      const lg = ctx.createGain(); lg.gain.value = 0; all.push(lg);
      lfo.disconnect(); lfo.connect(lg); lg.connect(pg.gain);
      skyNodes = { wf, wg, hg, pg, lg, srcs, all, gains };
    }
    const t = ctx.currentTime, n = skyNodes;
    n.wg.gain.setTargetAtTime(Math.max(0.0001, wind * 0.05), t, 0.3);
    n.wf.frequency.setTargetAtTime(380 + wind * 520, t, 0.4);
    n.hg.gain.setTargetAtTime(Math.max(0.0001, hum * 0.03), t, 0.3);
    n.pg.gain.setTargetAtTime(Math.max(0.0001, psy * 0.06), t, 0.3);
    n.lg.gain.setTargetAtTime(psy * 0.02, t, 0.3);
  }

  // Cama da entrada do Celebi: folha + pulso. rustle/pulse < 0 corta.
  let celebiAirNodes = null;
  function celebiAirStop() {
    if (!celebiAirNodes || !ctx) { celebiAirNodes = null; return; }
    const n = celebiAirNodes;
    celebiAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.12);
      n.og.gain.setTargetAtTime(0.0001, t, 0.12);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.o.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.og.disconnect(); n.b.disconnect(); } catch (e3) { /* já solto */ }
    }, 600);
  }
  function celebiAir(rustle, pulse, freq) {
    if (!ctx) return;
    if (rustle < 0 || pulse < 0) { celebiAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { celebiAirStop(); return; }
    if (!celebiAirNodes) {
      if (rustle <= 0.0004 && pulse <= 0.0004) return;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 480;
      b.Q.value = 0.7;
      b.connect(g);
      g.connect(sfxBus);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      src.connect(b);
      src.start();
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq || 523;
      const og = ctx.createGain();
      og.gain.value = 0.0001;
      o.connect(og);
      og.connect(sfxBus);
      o.start();
      celebiAirNodes = { g, og, o, src, b };
    }
    const t = ctx.currentTime;
    celebiAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, rustle), t, 0.35);
    celebiAirNodes.og.gain.setTargetAtTime(Math.max(0.0001, pulse), t, 0.4);
    if (freq > 0) celebiAirNodes.o.frequency.setTargetAtTime(freq, t, 0.45);
  }
  // Cama da entrada do Entei: ruído grave. rumble/sub < 0 corta.
  let enteiAirNodes = null;
  function enteiAirStop() {
    if (!enteiAirNodes || !ctx) { enteiAirNodes = null; return; }
    const n = enteiAirNodes;
    enteiAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.12);
      n.og.gain.setTargetAtTime(0.0001, t, 0.12);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.o.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.og.disconnect(); n.b.disconnect(); } catch (e3) { /* já solto */ }
    }, 600);
  }
  function enteiAir(rumble, sub, freq) {
    if (!ctx) return;
    if (rumble < 0 || sub < 0) { enteiAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { enteiAirStop(); return; }
    if (!enteiAirNodes) {
      if (rumble <= 0.0004 && sub <= 0.0004) return;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.value = 140;
      b.connect(g);
      g.connect(sfxBus);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      src.connect(b);
      src.start();
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq || 52;
      const og = ctx.createGain();
      og.gain.value = 0.0001;
      o.connect(og);
      og.connect(sfxBus);
      o.start();
      enteiAirNodes = { g, og, o, src, b };
    }
    const t = ctx.currentTime;
    enteiAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.28);
    enteiAirNodes.og.gain.setTargetAtTime(Math.max(0.0001, sub), t, 0.3);
    if (freq > 0) enteiAirNodes.o.frequency.setTargetAtTime(freq, t, 0.35);
  }
  function enteiThud() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 72, 32, 0.28, 0.08);
    hiss(0.16, 0.045, 'lowpass', 220, 70);
    INST.kick(ctx.currentTime, 0.5, sfxBus);
  }
  function enteiPop() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.07, 0.03, 'bandpass', 900, 420, 0, 0.8);
  }
  /** Rugido do Entei. big = 1 é o rugido final, mais longo, grave e com cauda de cristal. */
  function enteiRoar(big) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = big ? 1.5 : 1;
    tone('sawtooth', 96, 44, 0.82 * k, 0.06);
    tone('sawtooth', 142, 58, 0.7 * k, 0.035, 0.03);
    tone('square', 68, 38, 0.5 * k, 0.025, 0.02);
    tone('sawtooth', 58, 30, 1.1 * k, 0.045, 0.05);
    hiss(0.55 * k, 0.05, 'bandpass', 380, 160, 0, 0.6);
    hiss(0.9 * k, 0.03, 'lowpass', 900, 120, 0.04, 0.7);
    INST.kick(ctx.currentTime, 0.75, sfxBus);
    if (big) {
      INST.kick(ctx.currentTime + 0.22, 0.6, sfxBus);
      hiss(1.6, 0.03, 'highpass', 2600, 6800, 0.1, 0.8);
    }
  }
  /** Batida surda sob o chão: o coração da arena. */
  function enteiBeat(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.3, Math.min(1.4, p == null ? 0.6 : p));
    tone('sine', 62, 30, 0.42, 0.07 * k);
    tone('sine', 41, 26, 0.6, 0.05 * k, 0.02);
    hiss(0.3, 0.03 * k, 'lowpass', 260, 70, 0, 0.7);
    tone('sine', 62, 30, 0.3, 0.04 * k, 0.24);
  }
  /** Cristal que acende por dentro: sino vítreo (p = 0..1 muda a nota). */
  function enteiChime(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const sc = [392, 440, 523.3, 587.3, 659.3, 784, 880];
    const f = sc[Math.floor(Math.max(0, Math.min(0.999, p == null ? 0.5 : p)) * sc.length)];
    tone('sine', f, f, 1.5, 0.026);
    tone('triangle', f * 2.005, f * 2.005, 0.8, 0.01, 0.01);
    tone('sine', f * 3.98, f * 3.98, 0.4, 0.006, 0.02);
    tone('sine', f * 0.5, f * 0.5, 1.8, 0.012, 0.03);
  }
  /** Passo pesado com onda de calor: estalo de rocha + sopro. */
  function enteiStep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 84, 34, 0.34, 0.09);
    hiss(0.22, 0.06, 'lowpass', 300, 80, 0, 0.7);
    INST.kick(ctx.currentTime, 0.55, sfxBus);
    hiss(0.6, 0.035, 'bandpass', 1400, 600, 0.03, 1.4);
    for (let i = 0; i < 4; i++) tone('square', 900 + i * 310, 300, 0.04, 0.012, 0.04 + i * 0.07);
  }
  /** Cristais que se apagam e se desfazem em luz: cascata de vidro. */
  function enteiShatter() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 14; i++) {
      const f = 1400 + ((i * 337) % 2600);
      tone('sine', f, f * 0.8, 0.3 + (i % 4) * 0.1, 0.012, i * 0.09);
    }
    hiss(2.4, 0.04, 'highpass', 2400, 7200, 0, 0.8);
    tone('sine', 196, 392, 2.2, 0.018, 0.2);
  }
  /** Bufada curta e quente. */
  function enteiSnort() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.22, 0.07, 'bandpass', 700, 260, 0, 0.9);
    hiss(0.18, 0.035, 'highpass', 2200, 4200, 0.02, 0.8);
    tone('sine', 110, 70, 0.18, 0.04);
  }

  // Cama da entrada do Raikou: vento (ruído em banda) + zumbido grave. wind/sub < 0 corta.
  let raikouAirNodes = null;
  function raikouAirStop() {
    if (!raikouAirNodes || !ctx) { raikouAirNodes = null; return; }
    const n = raikouAirNodes;
    raikouAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.12);
      n.og.gain.setTargetAtTime(0.0001, t, 0.12);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.o.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.og.disconnect(); n.b.disconnect(); } catch (e3) { /* já solto */ }
    }, 600);
  }
  function raikouAir(wind, sub, freq) {
    if (!ctx) return;
    if (wind < 0 || sub < 0) { raikouAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { raikouAirStop(); return; }
    if (!raikouAirNodes) {
      if (wind <= 0.0004 && sub <= 0.0004) return;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = 520;
      b.Q.value = 0.55;
      b.connect(g);
      g.connect(sfxBus);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      src.connect(b);
      src.start();
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 46;
      const og = ctx.createGain();
      og.gain.value = 0.0001;
      o.connect(og);
      og.connect(sfxBus);
      o.start();
      raikouAirNodes = { g, og, o, src, b };
    }
    const t = ctx.currentTime;
    raikouAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.3);
    raikouAirNodes.og.gain.setTargetAtTime(Math.max(0.0001, sub), t, 0.35);
    if (freq > 0) raikouAirNodes.b.frequency.setTargetAtTime(freq, t, 0.25);
  }
  /** Trovão: 'far' = rolando ao longe; 'crack' = estalo seco + estrondo; 'final' = estalo longo. */
  function raikouThunder(kind) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    if (kind === 'far') {
      hiss(1.9, 0.07, 'lowpass', 260, 48, 0, 0.7);
      tone('sine', 58, 30, 1.6, 0.06, 0.05);
      hiss(1.2, 0.035, 'lowpass', 180, 40, 0.5, 0.7);
    } else if (kind === 'crack') {
      hiss(0.09, 0.3, 'highpass', 2400, 5200, 0, 0.8);
      hiss(0.22, 0.26, 'bandpass', 1800, 300, 0, 0.9);
      tone('sawtooth', 190, 38, 0.42, 0.11);
      tone('sine', 64, 26, 1.25, 0.16, 0.04);
      hiss(1.5, 0.12, 'lowpass', 380, 44, 0.08, 0.7);
      INST.kick(ctx.currentTime, 0.9, sfxBus);
    } else {
      hiss(0.07, 0.24, 'highpass', 2600, 5000, 0, 0.8);
      hiss(0.5, 0.2, 'bandpass', 1500, 240, 0, 0.8);
      tone('sawtooth', 160, 34, 0.5, 0.09);
      tone('sine', 60, 24, 1.7, 0.15, 0.05);
      hiss(2.0, 0.1, 'lowpass', 340, 40, 0.1, 0.7);
      INST.kick(ctx.currentTime, 0.8, sfxBus);
    }
  }
  /** Estalido curto de arco elétrico (p = 0..1: tamanho). */
  function raikouZap(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.15, Math.min(1, p == null ? 0.5 : p));
    hiss(0.05 + 0.05 * k, 0.05 + 0.07 * k, 'highpass', 2800 + 1400 * k, 6400, 0, 0.9);
    tone('square', 1700 + 600 * k, 260, 0.06 + 0.04 * k, 0.018 + 0.02 * k);
    if (k > 0.5) tone('sawtooth', 420, 90, 0.12, 0.03, 0.01);
  }
  function raikouThump() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 66, 28, 0.34, 0.2);
    hiss(0.18, 0.06, 'lowpass', 260, 60);
    INST.kick(ctx.currentTime, 0.7, sfxBus);
  }
  function raikouRoar() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sawtooth', 210, 92, 0.95, 0.07);
    tone('sawtooth', 318, 128, 0.82, 0.04, 0.03);
    tone('square', 140, 70, 0.7, 0.03, 0.02);
    hiss(0.7, 0.06, 'bandpass', 520, 190, 0, 0.6);
    hiss(0.9, 0.03, 'highpass', 3200, 5600, 0.05, 0.9);
    INST.kick(ctx.currentTime, 0.7, sfxBus);
  }
  /** Passada veloz: sopro que corre + estalos. */
  function raikouDash() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.1, 0.1, 'bandpass', 420, 2600, 0, 0.8);
    hiss(0.9, 0.05, 'highpass', 3000, 6200, 0.1, 0.9);
    tone('sawtooth', 130, 320, 0.5, 0.035);
    tone('sine', 52, 38, 0.8, 0.07);
  }
  function raikouSkid() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.5, 0.08, 'bandpass', 1900, 500, 0, 1.1);
    tone('sine', 78, 34, 0.25, 0.12);
  }

  // Cama da entrada do Suicune: vento frio (ruído em banda) + água corrente ao longe
  // (ruído agudo com gorgolejo de três LFOs). wind/water < 0 corta.
  let suicuneAirNodes = null;
  function suicuneAirStop() {
    if (!suicuneAirNodes || !ctx) { suicuneAirNodes = null; return; }
    const n = suicuneAirNodes;
    suicuneAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.15);
      n.wg.gain.setTargetAtTime(0.0001, t, 0.15);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.src2.stop(); n.l1.stop(); n.l2.stop(); n.l3.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.wg.disconnect(); n.b.disconnect(); n.b2.disconnect(); n.mod.disconnect(); } catch (e3) { /* já solto */ }
    }, 700);
  }
  function suicuneAir(wind, water, freq) {
    if (!ctx) return;
    if (wind < 0 || water < 0) { suicuneAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { suicuneAirStop(); return; }
    if (!suicuneAirNodes) {
      if (wind <= 0.0004 && water <= 0.0004) return;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 600; b.Q.value = 0.7;
      b.connect(g); g.connect(sfxBus);
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.connect(b); src.start();
      // água: ruído em banda alta cujo ganho gorgoleja
      const wg = ctx.createGain(); wg.gain.value = 0.0001;
      const mod = ctx.createGain(); mod.gain.value = 0.5;
      const b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 2100; b2.Q.value = 1.3;
      const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 0.83;
      src2.connect(b2); b2.connect(mod); mod.connect(wg); wg.connect(sfxBus); src2.start();
      const mkL = (f, d) => {
        const l = ctx.createOscillator(); l.type = 'sine'; l.frequency.value = f;
        const lg = ctx.createGain(); lg.gain.value = d; l.connect(lg); lg.connect(mod.gain); l.start();
        return l;
      };
      const l1 = mkL(5.3, 0.22), l2 = mkL(8.1, 0.16), l3 = mkL(12.7, 0.1);
      suicuneAirNodes = { g, wg, b, b2, mod, src, src2, l1, l2, l3 };
    }
    const t = ctx.currentTime;
    suicuneAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.35);
    suicuneAirNodes.wg.gain.setTargetAtTime(Math.max(0.0001, water), t, 0.4);
    if (freq > 0) suicuneAirNodes.b.frequency.setTargetAtTime(freq, t, 0.3);
  }
  /** Ponto de luz que acende: sininho de cristal (p = 0..1 varia a nota). */
  function suicuneChime(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const sc = [1318.5, 1480, 1760, 1975.5, 2217.5, 2637];
    const f = sc[Math.floor(Math.max(0, Math.min(0.999, p == null ? 0.5 : p)) * sc.length)];
    tone('sine', f, f, 0.9, 0.024);
    tone('sine', f * 2.01, f * 2.01, 0.5, 0.008, 0.01);
    tone('sine', f * 0.5, f * 0.5, 1.1, 0.01, 0.02);
  }
  /** Passo na água rasa: plip suave + sopro. */
  function suicuneStep(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.2, Math.min(1, p == null ? 0.6 : p));
    hiss(0.16, 0.05 * k, 'bandpass', 900, 2600, 0, 1.4);
    tone('sine', 520 + 140 * k, 210, 0.12, 0.035 * k);
    hiss(0.35, 0.02 * k, 'highpass', 4200, 6200, 0.03, 0.8);
  }
  /** Água que se espalha pelas pedras: chiado fino que sobe. */
  function suicuneSpread() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.4, 0.045, 'bandpass', 700, 3400, 0, 0.9);
    hiss(2.0, 0.02, 'highpass', 4500, 7000, 0.2, 0.8);
  }
  /** Purificação: acorde de cristal subindo + brilho. */
  function suicunePurify() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone('sine', f, f * 1.003, 1.8, 0.03, i * 0.11));
    tone('triangle', 261.6, 262, 2.2, 0.03);
    hiss(1.3, 0.04, 'highpass', 3000, 7000, 0.1, 0.8);
  }
  /** Pouso silencioso: sopro de água se abrindo. */
  function suicuneLand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.7, 0.07, 'bandpass', 500, 1800, 0, 0.8);
    tone('sine', 120, 52, 0.5, 0.06);
    hiss(0.9, 0.025, 'highpass', 3600, 6400, 0.05, 0.8);
  }
  /** Gotas que ficam suspensas: tilintar leve. */
  function suicuneDrip(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 1800 + 1400 * (p == null ? 0.5 : p);
    tone('sine', f, f * 0.7, 0.18, 0.012);
  }
  /** Chamado longo e claro: voz de sino/flauta com vibrato e harmônico. */
  function suicuneCall() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur) => {
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t0 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.5);
      g.gain.setValueAtTime(vol, t0 + dur - 0.8);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      const o = osc(type, f0, t0, t0 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t0 + 0.7);
      o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
      const l = ctx.createOscillator(); l.frequency.value = 5.2;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.012;
      l.connect(lg); lg.connect(o.frequency); l.start(t0 + 0.6); l.stop(t0 + dur + 0.1);
      bye(lg, t0 + dur + 0.3);
    };
    mkV('sine', 392, 880, 784, 0.07, 3.2);
    mkV('triangle', 784, 1760, 1568, 0.022, 3.2);
    mkV('sine', 587, 1318, 1174, 0.03, 3.2);
    hiss(2.4, 0.03, 'bandpass', 1800, 3600, 0.2, 1.8);
    tone('sine', 98, 70, 2.6, 0.05, 0.05);
  }

  // Cama da entrada do Ho-Oh: vento de tempestade (ruído em banda, gosta de rajadas) + ronco
  // grave de nuvem. wind/rumble < 0 corta.
  let hoohAirNodes = null;
  function hoohAirStop() {
    if (!hoohAirNodes || !ctx) { hoohAirNodes = null; return; }
    const n = hoohAirNodes;
    hoohAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.05);
      n.rg.gain.setTargetAtTime(0.0001, t, 0.4);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.src2.stop(); n.l1.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.rg.disconnect(); n.b.disconnect(); n.b2.disconnect(); n.mod.disconnect(); } catch (e3) { /* já solto */ }
    }, 900);
  }
  function hoohAir(wind, rumble, freq) {
    if (!ctx) return;
    if (wind < 0 || rumble < 0) { hoohAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { hoohAirStop(); return; }
    if (!hoohAirNodes) {
      if (wind <= 0.0004 && rumble <= 0.0004) return;
      const mod = ctx.createGain(); mod.gain.value = 0.7;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 520; b.Q.value = 0.55;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.connect(b); b.connect(mod); mod.connect(g); g.connect(sfxBus); src.start();
      const rg = ctx.createGain(); rg.gain.value = 0.0001;
      const b2 = ctx.createBiquadFilter(); b2.type = 'lowpass'; b2.frequency.value = 150; b2.Q.value = 0.8;
      const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 0.5;
      src2.connect(b2); b2.connect(rg); rg.connect(sfxBus); src2.start();
      const mkL = (f, d) => {
        const l = ctx.createOscillator(); l.type = 'sine'; l.frequency.value = f;
        const lg = ctx.createGain(); lg.gain.value = d; l.connect(lg); lg.connect(mod.gain); l.start();
        return l;
      };
      const l1 = mkL(0.31, 0.28), l2 = mkL(0.83, 0.16);
      hoohAirNodes = { g, rg, b, b2, mod, src, src2, l1, l2 };
    }
    const t = ctx.currentTime;
    hoohAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.25);
    hoohAirNodes.rg.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.4);
    if (freq > 0) hoohAirNodes.b.frequency.setTargetAtTime(freq, t, 0.25);
  }
  /** Trovão distante: ronco que rola e se afasta. */
  function hoohThunder(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.4, Math.min(1, p == null ? 0.7 : p));
    hiss(2.6, 0.1 * k, 'lowpass', 420, 70, 0, 0.7);
    hiss(1.6, 0.05 * k, 'bandpass', 160, 60, 0.15, 0.9);
    tone('sine', 58, 30, 2.2, 0.08 * k);
    tone('sine', 92, 44, 1.4, 0.03 * k, 0.1);
  }
  /** O vento para: um fôlego grave e o silêncio. */
  function hoohCalm() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 110, 48, 1.4, 0.05);
    hiss(0.7, 0.03, 'bandpass', 900, 260, 0, 0.8);
  }
  /** Brilho agudo de cristal (p = 0..1 escolhe a nota da escala pentatônica). */
  function hoohChime(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const sc = [880, 987.8, 1108.7, 1318.5, 1480, 1760, 1975.5, 2217.5];
    const f = sc[Math.floor(Math.max(0, Math.min(0.999, p == null ? 0.5 : p)) * sc.length)];
    tone('sine', f, f, 1.1, 0.02);
    tone('sine', f * 2.005, f * 2.005, 0.6, 0.007, 0.012);
    tone('triangle', f * 0.5, f * 0.5, 1.4, 0.006, 0.02);
  }
  /** A pena aparece: cintilar sutil descendo. */
  function hoohFeather() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [2637, 2217.5, 1975.5, 1568, 1318.5].forEach((f, i) => tone('sine', f, f * 0.998, 1.3, 0.014, i * 0.16));
    hiss(1.8, 0.012, 'highpass', 5200, 7800, 0.05, 0.7);
  }
  /** A pena toca o chão: sino dourado + onda de luz que se abre. */
  function hoohGold() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [392, 587.3, 784, 987.8, 1174.7, 1568].forEach((f, i) => tone('sine', f, f * 1.002, 2.6, 0.03, i * 0.07));
    tone('triangle', 196, 197, 2.8, 0.04);
    tone('sine', 65.4, 62, 1.8, 0.06);
    hiss(2.2, 0.035, 'bandpass', 800, 4200, 0, 0.9);
    hiss(1.8, 0.015, 'highpass', 5000, 8000, 0.15, 0.8);
  }
  /** Nuvens se abrindo: coro aéreo (quintas empilhadas) que cresce devagar. */
  function hoohShaft() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    [261.6, 392, 523.3, 784].forEach((f, i) => {
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t0 + 4.2);
      g.gain.setValueAtTime(0.0001, t0 + i * 0.12);
      g.gain.linearRampToValueAtTime(0.018 - i * 0.002, t0 + 1.6);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 4);
      osc(i % 2 ? 'triangle' : 'sine', f, t0 + i * 0.12, t0 + 4.1, g);
    });
  }
  /** Arco-íris se estendendo: harpa em escala subindo. */
  function hoohRainbow() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5].forEach((f, i) => {
      tone('sine', f, f, 1.5, 0.026, i * 0.19);
      tone('sine', f * 2, f * 2, 0.8, 0.007, i * 0.19 + 0.01);
    });
    hiss(2.2, 0.012, 'highpass', 4500, 7500, 0.1, 0.8);
  }
  /** Batida de asa distante: sopro e pancada grave. */
  function hoohFlap(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.25, Math.min(1, p == null ? 0.6 : p));
    hiss(0.55, 0.085 * k, 'bandpass', 220, 700, 0, 0.7);
    hiss(0.4, 0.03 * k, 'highpass', 2600, 4800, 0.05, 0.8);
    tone('sine', 82, 44, 0.3, 0.05 * k);
  }
  /** Rajada das asas abertas: o vento varre a névoa para fora. */
  function hoohGust() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.0, 0.13, 'bandpass', 260, 1500, 0, 0.6);
    hiss(1.6, 0.05, 'highpass', 2200, 6000, 0.1, 0.7);
    tone('sine', 70, 36, 1.2, 0.08);
  }
  /** Pouso firme: pancada grave com um sino dourado em cima. */
  function hoohLand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 90, 34, 0.9, 0.17);
    tone('sine', 46, 28, 1.1, 0.13);
    hiss(0.6, 0.1, 'lowpass', 900, 120, 0, 0.9);
    [523.3, 784, 1046.5, 1568].forEach((f, i) => tone('sine', f, f, 2.0, 0.024, 0.06 + i * 0.05));
    hiss(1.4, 0.02, 'highpass', 4000, 7000, 0.1, 0.8);
  }
  /** Chamado majestoso: voz clara e longa de flauta/sino, com vibrato, oitava e eco. */
  function hoohCall() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol, t1 + 0.35);
      g.gain.setValueAtTime(vol, t1 + dur - 1.0);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + 0.55);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = 5.6;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.014;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.5); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
    };
    mkV('sine', 330, 988, 880, 0.075, 3.6);
    mkV('triangle', 660, 1976, 1760, 0.02, 3.6);
    mkV('sine', 494, 1480, 1319, 0.032, 3.6, 0.04);
    mkV('sine', 988, 2960, 2637, 0.01, 3.4, 0.08);
    // eco distante
    mkV('sine', 330, 988, 880, 0.022, 3.0, 0.55);
    hiss(2.6, 0.03, 'bandpass', 1500, 4200, 0.15, 1.6);
    tone('sine', 82, 62, 2.8, 0.06, 0.05);
    tone('triangle', 164, 140, 2.4, 0.02, 0.1);
  }
  /** A pena se desfaz e sobe: cintilar ascendente. */
  function hoohDissolve() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [1046.5, 1318.5, 1568, 1975.5, 2349, 2637].forEach((f, i) => tone('sine', f, f * 1.004, 1.4, 0.013, i * 0.1));
    hiss(1.6, 0.014, 'highpass', 4800, 8000, 0.05, 0.8);
  }


  // Cama da entrada do Moltres: vento da cratera (ruído em banda) + ronco grave do vulcão. wind/rumble < 0 corta.
  let moltresAirNodes = null;
  function moltresAirStop() {
    if (!moltresAirNodes || !ctx) { moltresAirNodes = null; return; }
    const n = moltresAirNodes;
    moltresAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.15);
      n.rg.gain.setTargetAtTime(0.0001, t, 0.15);
      n.og.gain.setTargetAtTime(0.0001, t, 0.15);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.src2.stop(); n.o.stop(); n.l.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.rg.disconnect(); n.og.disconnect(); n.b.disconnect(); n.b2.disconnect(); n.mod.disconnect(); } catch (e3) { /* já solto */ }
    }, 700);
  }
  function moltresAir(wind, rumble, freq) {
    if (!ctx) return;
    if (wind < 0 || rumble < 0) { moltresAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { moltresAirStop(); return; }
    if (!moltresAirNodes) {
      if (wind <= 0.0004 && rumble <= 0.0004) return;
      const mod = ctx.createGain(); mod.gain.value = 0.72;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = freq || 420; b.Q.value = 0.5;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.connect(b); b.connect(mod); mod.connect(g); g.connect(sfxBus); src.start();
      const l = ctx.createOscillator(); l.type = 'sine'; l.frequency.value = 0.27;
      const lg = ctx.createGain(); lg.gain.value = 0.26; l.connect(lg); lg.connect(mod.gain); l.start();
      const rg = ctx.createGain(); rg.gain.value = 0.0001;
      const b2 = ctx.createBiquadFilter(); b2.type = 'lowpass'; b2.frequency.value = 120; b2.Q.value = 0.9;
      const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 0.45;
      src2.connect(b2); b2.connect(rg); rg.connect(sfxBus); src2.start();
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 38;
      const og = ctx.createGain(); og.gain.value = 0.0001;
      o.connect(og); og.connect(sfxBus); o.start();
      moltresAirNodes = { g, rg, og, b, b2, mod, src, src2, o, l };
    }
    const t = ctx.currentTime;
    moltresAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.3);
    moltresAirNodes.rg.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.35);
    moltresAirNodes.og.gain.setTargetAtTime(Math.max(0.0001, rumble * 0.7), t, 0.35);
    if (freq > 0) moltresAirNodes.b.frequency.setTargetAtTime(freq, t, 0.3);
  }
  /** Batida surda debaixo do chão: o vulcão respira. */
  function moltresBeat(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.3, Math.min(1.4, p == null ? 0.6 : p));
    tone('sine', 58, 28, 0.5, 0.075 * k);
    tone('sine', 38, 24, 0.7, 0.05 * k, 0.02);
    hiss(0.4, 0.03 * k, 'lowpass', 240, 60, 0, 0.7);
    for (let i = 0; i < 4; i++) tone('square', 1300 + ((i * 577) % 1500), 500, 0.025, 0.006 * k, 0.04 + i * 0.07);
  }
  /** Rachadura que acende: estalo de rocha e chiado de brasa (p = 0..1 sobe o tom). */
  function moltresCrack(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0, Math.min(1, p == null ? 0.5 : p));
    hiss(0.07, 0.07, 'bandpass', 2400 + k * 1200, 800, 0, 1.6);
    tone('triangle', 160 + k * 90, 70, 0.12, 0.05);
    hiss(0.55, 0.03, 'highpass', 3200, 6400, 0.04, 0.8);
    for (let i = 0; i < 5; i++) tone('square', 1800 + ((i * 431) % 2200), 700, 0.02, 0.008, 0.06 + i * 0.05);
  }
  /** Coluna de fogo que irrompe: estouro grave, ronco e rugido de chama que sobe. */
  function moltresErupt() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 70, 28, 1.1, 0.2);
    tone('sine', 44, 24, 1.6, 0.14, 0.02);
    INST.kick(ctx.currentTime, 0.8, sfxBus);
    hiss(2.8, 0.13, 'bandpass', 180, 1500, 0, 0.6);
    hiss(2.2, 0.07, 'lowpass', 1400, 140, 0.1, 0.7);
    hiss(2.6, 0.035, 'highpass', 2800, 6800, 0.1, 0.8);
    tone('sawtooth', 120, 60, 1.8, 0.04, 0.1);
    for (let i = 0; i < 9; i++) tone('square', 1100 + ((i * 613) % 2600), 400, 0.03, 0.01, 0.2 + i * 0.13);
  }
  /** Grito distante de Moltres: longo, agudo, que se afasta (far 0..1 = quão longe). */
  function moltresScreech(far) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = 1 - 0.55 * (far == null ? 0 : far);
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol * k, t1 + 0.12);
      g.gain.setValueAtTime(vol * k, t1 + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + dur * 0.3);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = 7.5;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.03;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.1); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
    };
    mkV('sawtooth', 620, 1700, 1100, 0.035, 1.9);
    mkV('sine', 1240, 3400, 2200, 0.02, 1.9, 0.02);
    mkV('square', 310, 850, 520, 0.012, 1.9, 0.04);
    hiss(1.4, 0.02 * k, 'bandpass', 2200, 4200, 0.05, 1.5);
  }
  /** Clarão vermelho nas nuvens: trovão fundo e quente. */
  function moltresRoll() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.4, 0.11, 'lowpass', 520, 70, 0, 0.7);
    tone('sine', 62, 28, 1.8, 0.1);
    hiss(1.4, 0.04, 'bandpass', 220, 90, 0.1, 0.9);
  }
  /** Voo rasante: o ar rasga (doppler) e deixa um chiado de brasas. */
  function moltresPass() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.2, 0.12, 'bandpass', 1900, 240, 0, 0.9);
    hiss(2.4, 0.04, 'highpass', 3600, 1800, 0.05, 0.8);
    tone('sawtooth', 840, 300, 1.8, 0.025);
    for (let i = 0; i < 14; i++) tone('square', 1500 + ((i * 379) % 2400), 600, 0.025, 0.008, 0.3 + i * 0.12);
  }
  /** Batida de asa de fogo: sopro grave com estalos (p = 0..1 força). */
  function moltresFlap(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.25, Math.min(1, p == null ? 0.6 : p));
    hiss(0.55, 0.09 * k, 'bandpass', 240, 800, 0, 0.7);
    hiss(0.4, 0.035 * k, 'highpass', 2800, 5600, 0.04, 0.8);
    tone('sine', 78, 40, 0.32, 0.055 * k);
    for (let i = 0; i < 3; i++) tone('square', 1700 + ((i * 523) % 1800), 600, 0.02, 0.01 * k, 0.05 + i * 0.07);
  }
  /** Rajada das asas: o vento empurra as chamas das rachaduras para fora. */
  function moltresGust() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.0, 0.15, 'bandpass', 220, 1700, 0, 0.6);
    hiss(1.6, 0.06, 'highpass', 2400, 6400, 0.1, 0.7);
    tone('sine', 66, 34, 1.3, 0.1);
    tone('sawtooth', 180, 90, 0.9, 0.02, 0.05);
  }
  /** Pouso: pancada grave e o anel de fogo correndo pelas rachaduras. */
  function moltresLand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 84, 30, 1.0, 0.19);
    tone('sine', 44, 26, 1.2, 0.13, 0.02);
    INST.kick(ctx.currentTime, 0.7, sfxBus);
    hiss(0.7, 0.1, 'lowpass', 1000, 120, 0, 0.9);
    hiss(1.3, 0.1, 'bandpass', 300, 2200, 0.05, 0.7);
    hiss(1.2, 0.04, 'highpass', 3600, 7000, 0.1, 0.8);
    for (let i = 0; i < 12; i++) tone('square', 1300 + ((i * 457) % 2800), 500, 0.03, 0.01, 0.1 + i * 0.07);
  }
  /** Chamado do Moltres: grito potente de ave de fogo, com vibrato, harmônicos e rugido de chama por baixo. */
  function moltresCall() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay, vib) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol, t1 + 0.18);
      g.gain.setValueAtTime(vol, t1 + dur - 1.0);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + 0.45);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = vib || 6.2;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.022;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.4); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
    };
    mkV('sawtooth', 380, 1180, 860, 0.07, 3.4);
    mkV('square', 190, 590, 430, 0.03, 3.4, 0.02);
    mkV('sine', 760, 2360, 1720, 0.035, 3.4, 0.03);
    mkV('triangle', 1520, 4720, 3440, 0.01, 3.2, 0.05);
    // eco
    mkV('sawtooth', 380, 1180, 860, 0.02, 2.8, 0.5);
    hiss(3.0, 0.07, 'bandpass', 500, 2600, 0.05, 0.9);
    hiss(2.4, 0.03, 'highpass', 3200, 7000, 0.2, 0.8);
    tone('sine', 58, 40, 3.0, 0.08, 0.05);
    INST.kick(ctx.currentTime, 0.6, sfxBus);
  }
  /** A fumaça se acende por trás: crepitar quente que sobe. */
  function moltresHalo() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.4, 0.05, 'bandpass', 300, 1400, 0, 0.7);
    for (let i = 0; i < 10; i++) tone('square', 1400 + ((i * 541) % 2600), 500, 0.025, 0.007, 0.1 + i * 0.16);
  }

  // Cama da entrada do Articuno: vento de montanha (ruído em banda, em rajadas) + uivo fino que sobe e desce. wind/howl < 0 corta.
  let articunoAirNodes = null;
  function articunoAirStop() {
    if (!articunoAirNodes || !ctx) { articunoAirNodes = null; return; }
    const n = articunoAirNodes;
    articunoAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.15);
      n.hg.gain.setTargetAtTime(0.0001, t, 0.15);
      n.rg.gain.setTargetAtTime(0.0001, t, 0.15);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.src2.stop(); n.o.stop(); n.o2.stop(); n.l.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.hg.disconnect(); n.rg.disconnect(); n.b.disconnect(); n.b2.disconnect(); n.mod.disconnect(); } catch (e3) { /* já solto */ }
    }, 700);
  }
  function articunoAir(wind, howl, freq) {
    if (!ctx) return;
    if (wind < 0 || howl < 0) { articunoAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { articunoAirStop(); return; }
    if (!articunoAirNodes) {
      if (wind <= 0.0004 && howl <= 0.0004) return;
      const mod = ctx.createGain(); mod.gain.value = 0.7;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = freq || 500; b.Q.value = 0.55;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.connect(b); b.connect(mod); mod.connect(g); g.connect(sfxBus); src.start();
      const l = ctx.createOscillator(); l.type = 'sine'; l.frequency.value = 0.23;
      const lg = ctx.createGain(); lg.gain.value = 0.28; l.connect(lg); lg.connect(mod.gain); l.start();
      // chiado agudo de neve ao vento
      const rg = ctx.createGain(); rg.gain.value = 0.0001;
      const b2 = ctx.createBiquadFilter(); b2.type = 'highpass'; b2.frequency.value = 3400; b2.Q.value = 0.6;
      const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 1.3;
      src2.connect(b2); b2.connect(rg); rg.connect(sfxBus); src2.start();
      // uivo: seno fino cuja altura vai e vem
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 640;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 0.31;
      const og = ctx.createGain(); og.gain.value = 150; o2.connect(og); og.connect(o.frequency);
      const l2 = ctx.createOscillator(); l2.type = 'sine'; l2.frequency.value = 0.17;
      const lg2 = ctx.createGain(); lg2.gain.value = 0.0004; l2.connect(lg2);
      const hg = ctx.createGain(); hg.gain.value = 0.0001; lg2.connect(hg.gain);
      o.connect(hg); hg.connect(sfxBus); o.start(); o2.start(); l2.start();
      articunoAirNodes = { g, hg, rg, b, b2, mod, src, src2, o, o2, l, l2 };
    }
    const t = ctx.currentTime;
    articunoAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.3);
    articunoAirNodes.rg.gain.setTargetAtTime(Math.max(0.0001, wind * 0.32), t, 0.4);
    articunoAirNodes.hg.gain.setTargetAtTime(Math.max(0.0001, howl), t, 0.5);
    if (freq > 0) articunoAirNodes.b.frequency.setTargetAtTime(freq, t, 0.3);
  }
  /** Rajada forte (flash, batida grande): sopro cheio que varre o campo. */
  function articunoGust(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.3, Math.min(1.3, p == null ? 0.8 : p));
    hiss(1.9, 0.13 * k, 'bandpass', 260, 1800, 0, 0.6);
    hiss(1.6, 0.06 * k, 'highpass', 2600, 7000, 0.08, 0.7);
    tone('sine', 62, 34, 1.2, 0.08 * k);
  }
  /** Batida de asa de gelo: sopro de ar frio com um estalinho de cristal (p = 0..1 força). */
  function articunoFlap(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.25, Math.min(1, p == null ? 0.6 : p));
    hiss(0.6, 0.085 * k, 'bandpass', 300, 1100, 0, 0.7);
    hiss(0.45, 0.04 * k, 'highpass', 3000, 6200, 0.04, 0.8);
    tone('sine', 88, 44, 0.34, 0.05 * k);
    tone('sine', 2600 + k * 500, 2200, 0.1, 0.006 * k, 0.05);
  }
  /** Clarão azul nas nuvens: trovão surdo e longo, com um brilho de cristal por cima. */
  function articunoFlash() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.6, 0.1, 'lowpass', 460, 60, 0, 0.7);
    tone('sine', 58, 28, 2.0, 0.09);
    tone('sine', 1760, 3520, 0.9, 0.012, 0.05);
    tone('sine', 2637, 4186, 0.9, 0.008, 0.1);
    hiss(1.2, 0.025, 'highpass', 5200, 8000, 0.05, 0.8);
  }
  /** Grito longe: agudo, limpo e frio, que se afasta (far 0..1). */
  function articunoScreech(far) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = 1 - 0.55 * (far == null ? 0 : far);
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol * k, t1 + 0.16);
      g.gain.setValueAtTime(vol * k, t1 + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + dur * 0.35);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = 5.2;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.02;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.1); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
    };
    mkV('sine', 1500, 2500, 1900, 0.04, 2.1);
    mkV('triangle', 750, 1250, 950, 0.02, 2.1, 0.02);
    mkV('sine', 3000, 5000, 3800, 0.008, 2.1, 0.03);
    hiss(1.5, 0.014 * k, 'bandpass', 3000, 5200, 0.05, 1.4);
  }
  /** A onda de frio: estalos de gelo que correm e sobem, rangido e brilho de vidro. */
  function articunoFreeze() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(3.2, 0.06, 'highpass', 2400, 7600, 0, 0.8);
    hiss(2.6, 0.05, 'bandpass', 500, 2800, 0.05, 0.9);
    tone('sawtooth', 130, 70, 1.8, 0.02);
    tone('sine', 52, 36, 2.4, 0.07);
    for (let i = 0; i < 26; i++) tone('square', 2200 + ((i * 731) % 3200), 900, 0.018, 0.008, 0.04 + i * 0.085);
    [1568, 2093, 2637, 3136, 3951].forEach((f, i) => tone('sine', f, f * 1.003, 1.2, 0.01, 0.15 + i * 0.22));
  }
  /** Cristal que brilha: sino de vidro (k escolhe a nota). */
  function articunoChime(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = [1568, 1760, 2093, 2349, 2637, 3136][((k == null ? 0 : k) | 0) % 6];
    tone('sine', f, f * 1.002, 1.1, 0.012);
    tone('sine', f * 2.01, f * 2.01, 0.7, 0.004, 0.01);
    tone('triangle', f * 0.5, f * 0.5, 0.5, 0.005, 0.01);
  }
  /** Chamado do Articuno: grito agudo e límpido, com batimento entre as vozes, eco e vento por baixo. */
  function articunoCall() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay, vib) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol, t1 + 0.2);
      g.gain.setValueAtTime(vol, t1 + dur - 1.0);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + 0.5);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = vib || 5.4;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.018;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.4); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
    };
    mkV('sine', 1100, 2300, 1700, 0.07, 3.6);
    mkV('sine', 1112, 2326, 1718, 0.05, 3.6, 0.02, 5.9);
    mkV('triangle', 550, 1150, 850, 0.035, 3.6, 0.03);
    mkV('sine', 2200, 4600, 3400, 0.018, 3.4, 0.05);
    mkV('sine', 3300, 6900, 5100, 0.006, 3.2, 0.06);
    mkV('sine', 1100, 2300, 1700, 0.022, 3.0, 0.55);
    hiss(3.2, 0.06, 'bandpass', 400, 2400, 0.05, 0.9);
    hiss(2.6, 0.025, 'highpass', 4200, 8000, 0.2, 0.8);
    tone('sine', 54, 38, 3.0, 0.07, 0.05);
  }
  /** Pouso: pancada abafada na neve, o anel de ar e o gelo estalando em volta. */
  function articunoLand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 78, 32, 0.9, 0.15);
    tone('sine', 46, 26, 1.1, 0.1, 0.02);
    INST.kick(ctx.currentTime, 0.5, sfxBus);
    hiss(1.4, 0.1, 'bandpass', 500, 2200, 0, 0.7);
    hiss(1.2, 0.04, 'highpass', 3600, 7400, 0.06, 0.8);
    for (let i = 0; i < 10; i++) tone('square', 2400 + ((i * 677) % 2800), 900, 0.02, 0.008, 0.08 + i * 0.06);
  }
  /** Cristais que caem e se fincam no gelo: pancadas de vidro, uma depois da outra. */
  function articunoDrop(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 520 + (((k || 0) * 191) % 700);
    tone('triangle', f, f * 0.6, 0.18, 0.04);
    tone('sine', f * 3.1, f * 3.1, 0.4, 0.008, 0.01);
    hiss(0.18, 0.04, 'bandpass', 2600, 1400, 0, 1.2);
  }

  function celebiChirp() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 1800;
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.02, now + 0.02);
    g.gain.linearRampToValueAtTime(0.0001, now + 0.08);
    o.connect(g);
    g.connect(sfxBus);
    o.start(now);
    o.stop(now + 0.09);
  }

  /** Canto de pássaro ao longe (p 0..2 escolhe a frase): dois ou três trinados curtos. */
  function celebiBird(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const ph = [[2600, 3300, 2900, 3600], [3100, 2500, 3400], [2300, 2900, 2500, 3200, 2700]][(p | 0) % 3];
    ph.forEach((f, i) => {
      tone('sine', f, f * 1.12, 0.09, 0.011, i * 0.12);
      tone('sine', f * 2, f * 2.1, 0.05, 0.003, i * 0.12);
    });
  }
  /** Folha que toca a pedra: tique seco e curto. */
  function celebiTick() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.05, 0.05, 'bandpass', 3200, 1800, 0, 2.2);
    tone('sine', 880, 440, 0.07, 0.02);
  }
  /** O tempo ao contrário: varredura que sobe, com sopro. */
  function celebiRewind() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.6, 0.03, 'bandpass', 300, 3600, 0, 1.2);
    [392, 523.3, 659.3, 784].forEach((f, i) => tone('sine', f, f * 1.01, 1.0, 0.012, 0.15 + i * 0.14));
  }
  /** Ar se distorcendo: zumbido fino que vibra. */
  function celebiShimmer() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 523, 1046, 1.3, 0.014);
    tone('triangle', 784, 1568, 1.3, 0.008, 0.1);
    hiss(1.2, 0.02, 'highpass', 3000, 7000, 0.1, 0.8);
  }
  /** Portal se abrindo: acorde de sinos verdes e dourados com um sopro. */
  function celebiPortal() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [392, 523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => {
      tone('sine', f, f * 1.002, 1.9, 0.03, i * 0.09);
      tone('sine', f * 2.01, f * 2.01, 0.9, 0.008, i * 0.09 + 0.02);
    });
    tone('triangle', 196, 262, 1.8, 0.035);
    hiss(1.1, 0.045, 'bandpass', 500, 2600, 0, 0.9);
    hiss(1.4, 0.02, 'highpass', 4200, 7000, 0.2, 0.8);
  }
  /** Celebi saindo da luz: arpejo leve subindo. */
  function celebiOut() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [659.3, 784, 988, 1175, 1568].forEach((f, i) => tone('sine', f, f * 1.004, 0.7, 0.026, i * 0.07));
    hiss(0.8, 0.035, 'bandpass', 900, 3800, 0, 1.1);
  }
  /** Semente rachando a pedra e a vegetação brotando: estalo e marimba em cascata. */
  function celebiBloom() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.12, 0.08, 'bandpass', 1400, 600, 0, 1.8);
    tone('sine', 140, 70, 0.4, 0.06);
    [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5].forEach((f, i) => {
      tone('triangle', f, f, 0.5, 0.022, 0.15 + i * 0.16);
      tone('sine', f * 2, f * 2, 0.3, 0.006, 0.15 + i * 0.16);
    });
    hiss(2.6, 0.03, 'bandpass', 600, 2400, 0.2, 0.7);
  }
  /** Outra época: relógio ao contrário, pulso grave e brilho. */
  function celebiEra() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.0, 0.05, 'bandpass', 4200, 400, 0, 1.4);
    tone('sine', 110, 82, 1.1, 0.05, 0.1);
    for (let i = 0; i < 4; i++) tone('square', 1700 - i * 130, 1400 - i * 130, 0.03, 0.012, 0.1 + i * 0.16);
    hiss(0.8, 0.03, 'highpass', 3600, 6800, 0.5, 0.8);
  }
  /** Onda de luz: a floresta toda respira. */
  function celebiWave() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.9, 0.07, 'bandpass', 380, 2600, 0, 0.7);
    [329.6, 392, 493.9, 659.3].forEach((f, i) => tone('sine', f, f * 1.003, 2.2, 0.03, i * 0.05));
    tone('sine', 82, 70, 1.9, 0.05);
    hiss(2.0, 0.025, 'highpass', 3500, 6600, 0.1, 0.8);
  }
  /** Asas abertas e anel de folhas: brilho subindo. */
  function celebiRing() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [784, 988, 1175, 1480, 1760, 2093].forEach((f, i) => tone('sine', f, f * 1.005, 0.9, 0.02, i * 0.1));
    tone('triangle', 392, 523.3, 1.4, 0.03);
    hiss(1.2, 0.03, 'bandpass', 1200, 5200, 0, 1.0);
  }
  /** Anel que se desfaz em partículas: tilintar que some. */
  function celebiDust() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 7; i++) tone('sine', 2200 + i * 310, 1900 + i * 200, 0.3, 0.008, i * 0.07);
    hiss(1.0, 0.02, 'highpass', 4800, 7600, 0, 0.8);
  }

  /** Nota de cristal ao longe (k escolhe a altura): ataque curto e cauda longa. */
  function mewNote(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = [1318.5, 1760, 1568, 2093, 1175, 1480][((k | 0) % 6 + 6) % 6];
    tone('sine', f, f * 0.998, 1.8, 0.022);
    tone('sine', f * 2.01, f * 2.01, 1.1, 0.007, 0.01);
    tone('sine', f * 3.02, f * 3.02, 0.6, 0.003, 0.01);
  }
  /** Ponto de luz que nasce: tilintar fino que sobe. */
  function mewSpark() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 2093, 3136, 0.5, 0.014);
    tone('sine', 3136, 3136, 0.8, 0.006, 0.12);
    hiss(0.7, 0.012, 'highpass', 5000, 8000, 0, 0.8);
  }
  /** Esfera completa: acorde de vidro que respira. */
  function mewOrb() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [523.3, 784, 1046.5, 1568].forEach((f, i) => {
      tone('sine', f, f * 1.003, 1.8, 0.02, i * 0.07);
      tone('sine', f * 2.01, f * 2.01, 0.8, 0.005, i * 0.07 + 0.02);
    });
    tone('triangle', 196, 262, 1.4, 0.02);
  }
  /** Esfera que se fecha: estalo suave e varredura descendente. */
  function mewClose() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 1568, 220, 0.34, 0.026);
    tone('sine', 98, 55, 0.3, 0.04, 0.2);
    hiss(0.3, 0.03, 'bandpass', 3800, 700, 0.18, 1.6);
    tone('sine', 2637, 2637, 0.5, 0.008, 0.28);
  }
  /** Mew surge: duas notas curtas e um sopro. */
  function mewAppear() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 1174.7, 1174.7, 0.9, 0.02);
    tone('sine', 1568, 1568, 1.1, 0.018, 0.11);
    hiss(0.7, 0.02, 'bandpass', 800, 3200, 0, 0.9);
  }
  /** Passagem veloz: sopro que cruza e uma nota que desce. */
  function mewWhoosh(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const dn = (k | 0) % 2;
    hiss(0.45, 0.035, 'bandpass', dn ? 3400 : 500, dn ? 600 : 3400, 0, 1.4);
    tone('triangle', dn ? 1480 : 880, dn ? 700 : 1480, 0.35, 0.014);
  }
  /** Imagens que aparecem: três notas descendo, cada uma um pouco mais fraca. */
  function mewEcho() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [1568, 1175, 880].forEach((f, i) => {
      tone('sine', f, f * 0.99, 0.7, 0.02 - i * 0.004, i * 0.22);
      tone('sine', f * 2, f * 2, 0.3, 0.004, i * 0.22);
    });
    hiss(0.7, 0.012, 'highpass', 4600, 7600, 0, 0.8);
  }
  /** Cópia que pisca e some. */
  function mewBlink() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 3; i++) tone('sine', 2637 - i * 300, 1400, 0.06, 0.012, i * 0.09);
  }
  /** Onda de luz pelo piso: pulso grave e acorde fundo que se abre. */
  function mewPulse() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 98, 73, 2.8, 0.06);
    tone('sine', 49, 41, 3.2, 0.05, 0.05);
    [392, 493.9, 587.3, 784].forEach((f, i) => tone('sine', f, f * 1.002, 3.0, 0.02, i * 0.12));
    hiss(3.0, 0.045, 'bandpass', 300, 2200, 0, 0.7);
    hiss(2.6, 0.015, 'highpass', 3800, 6800, 0.3, 0.8);
  }
  /** Olhos que se abrem: arpejo claro subindo. */
  function mewOpen() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone('sine', f, f * 1.004, 0.9, 0.02, i * 0.08));
    tone('triangle', 392, 523.3, 1.4, 0.026);
  }
  /** Luz que se concentra e se dissipa. */
  function mewGlow() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.1, 0.04, 'bandpass', 400, 4200, 0, 1.0);
    for (let i = 0; i < 6; i++) tone('sine', 1760 + i * 260, 1500 + i * 150, 0.5, 0.008, 0.9 + i * 0.07);
  }
  /** Passo à frente: sopro e um toque leve de cristal. */
  function mewStep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 140, 70, 0.22, 0.045);
    tone('sine', 1760, 1760, 0.9, 0.012, 0.05);
    hiss(0.3, 0.02, 'bandpass', 900, 500, 0, 1.2);
  }

  // Cama da entrada do Zapdos: vento do mar (ruído em banda) + zumbido elétrico (50 Hz com crepitar). wind/hum < 0 corta.
  let zapdosAirNodes = null;
  function zapdosAirStop() {
    if (!zapdosAirNodes || !ctx) { zapdosAirNodes = null; return; }
    const n = zapdosAirNodes;
    zapdosAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.g.gain.setTargetAtTime(0.0001, t, 0.15);
      n.hg.gain.setTargetAtTime(0.0001, t, 0.15);
      n.cg.gain.setTargetAtTime(0.0001, t, 0.15);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.src.stop(); n.src2.stop(); n.o.stop(); n.o2.stop(); n.l.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { n.g.disconnect(); n.hg.disconnect(); n.cg.disconnect(); n.b.disconnect(); n.b2.disconnect(); n.mod.disconnect(); n.cm.disconnect(); } catch (e3) { /* já solto */ }
    }, 700);
  }
  function zapdosAir(wind, hum, freq) {
    if (!ctx) return;
    if (wind < 0 || hum < 0) { zapdosAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { zapdosAirStop(); return; }
    if (!zapdosAirNodes) {
      if (wind <= 0.0004 && hum <= 0.0004) return;
      const mod = ctx.createGain(); mod.gain.value = 0.7;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = freq || 500; b.Q.value = 0.55;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.connect(b); b.connect(mod); mod.connect(g); g.connect(sfxBus); src.start();
      const l = ctx.createOscillator(); l.type = 'sine'; l.frequency.value = 0.31;
      const lg = ctx.createGain(); lg.gain.value = 0.28; l.connect(lg); lg.connect(mod.gain); l.start();
      // zumbido elétrico
      const hg = ctx.createGain(); hg.gain.value = 0.0001;
      const b2 = ctx.createBiquadFilter(); b2.type = 'lowpass'; b2.frequency.value = 420; b2.Q.value = 1.2;
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 100.7;
      const o2g = ctx.createGain(); o2g.gain.value = 0.4;
      o.connect(b2); o2.connect(o2g); o2g.connect(b2); b2.connect(hg); hg.connect(sfxBus); o.start(); o2.start();
      // crepitar: chiado agudo picotado por um oscilador rápido
      const cg = ctx.createGain(); cg.gain.value = 0.0001;
      const cm = ctx.createGain(); cm.gain.value = 0.5;
      const cb = ctx.createBiquadFilter(); cb.type = 'highpass'; cb.frequency.value = 3600;
      const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 1.7;
      src2.connect(cb); cb.connect(cm); cm.connect(cg); cg.connect(sfxBus); src2.start();
      const l2 = ctx.createOscillator(); l2.type = 'sawtooth'; l2.frequency.value = 17;
      const l2g = ctx.createGain(); l2g.gain.value = 0.5; l2.connect(l2g); l2g.connect(cm.gain); l2.start();
      zapdosAirNodes = { g, hg, cg, b, b2, mod, cm, src, src2, o, o2, l, l2 };
    }
    const t = ctx.currentTime;
    zapdosAirNodes.g.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.3);
    zapdosAirNodes.hg.gain.setTargetAtTime(Math.max(0.0001, hum), t, 0.35);
    zapdosAirNodes.cg.gain.setTargetAtTime(Math.max(0.0001, hum * 0.45), t, 0.35);
    if (freq > 0) zapdosAirNodes.b.frequency.setTargetAtTime(freq, t, 0.3);
  }
  /** Trovão: far 0..1 (0 = em cima, 1 = muito longe). Estalo seco só quando está perto. */
  function zapdosThunder(far) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = Math.max(0, Math.min(1, far == null ? 0.5 : far)), k = 1 - 0.6 * f;
    if (f < 0.5) hiss(0.18, 0.12 * k, 'bandpass', 3800, 900, 0, 0.9);
    hiss(2.8 + f * 1.4, 0.13 * k, 'lowpass', 700 - 380 * f, 70, 0.04 + f * 0.25, 0.7);
    tone('sine', 66 - 14 * f, 26, 2.0 + f, 0.12 * k, 0.06 + f * 0.25);
    hiss(1.6, 0.045 * k, 'bandpass', 240, 90, 0.4 + f * 0.4, 0.9);
  }
  /** Crepitar de faísca: estalos curtos (k = 0..1). */
  function zapdosCrackle(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const p = Math.max(0.2, Math.min(1, k == null ? 0.6 : k));
    hiss(0.08, 0.06 * p, 'highpass', 4200, 7200, 0, 0.8);
    for (let i = 0; i < 6; i++) tone('square', 1500 + ((i * 653) % 2900), 400, 0.018, 0.012 * p, 0.015 + i * 0.045);
  }
  /** Raio que desce no mar: estalo, trovão fundo e chiado. */
  function zapdosStrike() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.35, 0.2, 'bandpass', 4200, 600, 0, 0.8);
    hiss(0.7, 0.1, 'highpass', 5200, 2200, 0, 0.7);
    tone('sawtooth', 2400, 120, 0.3, 0.05);
    tone('sine', 70, 26, 1.6, 0.2, 0.05);
    INST.kick(ctx.currentTime, 0.9, sfxBus);
    hiss(2.6, 0.14, 'lowpass', 600, 60, 0.12, 0.7);
  }
  /** Batida das asas com descarga correndo pelos sulcos (p = 0..1). */
  function zapdosFlap(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0.25, Math.min(1, p == null ? 0.6 : p));
    hiss(0.5, 0.08 * k, 'bandpass', 260, 900, 0, 0.7);
    tone('sine', 84, 40, 0.28, 0.05 * k);
    hiss(0.3, 0.05 * k, 'highpass', 3800, 6800, 0.03, 0.8);
    tone('sawtooth', 1900, 260, 0.34, 0.016 * k, 0.04);
    for (let i = 0; i < 4; i++) tone('square', 1700 + ((i * 487) % 2300), 500, 0.02, 0.01 * k, 0.05 + i * 0.05);
  }
  /** Passagem veloz: o ar rasga com zumbido elétrico que muda de tom. */
  function zapdosPass() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.0, 0.1, 'bandpass', 2200, 280, 0, 0.9);
    tone('sawtooth', 920, 240, 1.6, 0.03);
    tone('square', 460, 120, 1.6, 0.012);
    hiss(1.6, 0.035, 'highpass', 4200, 2000, 0.05, 0.8);
  }
  /** Clarão e mergulho: o céu estoura e a ave despenca. */
  function zapdosDive() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.5, 0.16, 'highpass', 5200, 1800, 0, 0.8);
    tone('sine', 62, 26, 1.0, 0.12);
    hiss(1.1, 0.13, 'bandpass', 3000, 260, 0.05, 0.9);
    tone('sawtooth', 1300, 150, 1.0, 0.03, 0.05);
  }
  /** Pouso: pancada grave e a onda elétrica correndo pelos sulcos. */
  function zapdosLand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 88, 30, 0.9, 0.2);
    tone('sine', 46, 26, 1.2, 0.13, 0.02);
    INST.kick(ctx.currentTime, 0.7, sfxBus);
    hiss(0.7, 0.1, 'lowpass', 1100, 120, 0, 0.9);
    hiss(1.4, 0.07, 'highpass', 3800, 7600, 0.04, 0.8);
    tone('sawtooth', 2600, 160, 1.3, 0.035, 0.05);
    for (let i = 0; i < 12; i++) tone('square', 1400 + ((i * 521) % 2800), 450, 0.025, 0.01, 0.08 + i * 0.07);
  }
  /** Grito distante de Zapdos: agudo e picotado, se afasta (far 0..1). */
  function zapdosScreech(far) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = 1 - 0.55 * (far == null ? 0 : far);
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol * k, t1 + 0.08);
      g.gain.setValueAtTime(vol * k, t1 + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + dur * 0.25);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = 14;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.05;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.05); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
    };
    mkV('sawtooth', 1100, 2300, 1700, 0.03, 1.4);
    mkV('square', 550, 1150, 850, 0.012, 1.4, 0.02);
    hiss(1.0, 0.02 * k, 'bandpass', 3600, 5200, 0.05, 1.4);
  }
  /** Chamado do Zapdos: grito agudo de ave de rapina, picotado por eletricidade, com crepitar e trovão por baixo. */
  function zapdosCall() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    const mkV = (type, f0, f1, f2, vol, dur, delay, vib) => {
      const t1 = t0 + (delay || 0);
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t1 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t1);
      g.gain.linearRampToValueAtTime(vol, t1 + 0.1);
      g.gain.setValueAtTime(vol, t1 + dur - 0.9);
      g.gain.exponentialRampToValueAtTime(0.0005, t1 + dur);
      const o = osc(type, f0, t1, t1 + dur + 0.05, g);
      o.frequency.exponentialRampToValueAtTime(f1, t1 + 0.3);
      o.frequency.exponentialRampToValueAtTime(f2, t1 + dur);
      const l = ctx.createOscillator(); l.frequency.value = vib || 13;
      const lg = ctx.createGain(); lg.gain.value = f1 * 0.045;
      l.connect(lg); lg.connect(o.frequency); l.start(t1 + 0.2); l.stop(t1 + dur + 0.1);
      bye(lg, t1 + dur + 0.3);
      // tremolo elétrico
      const tl = ctx.createOscillator(); tl.type = 'square'; tl.frequency.value = 23;
      const tg = ctx.createGain(); tg.gain.value = vol * 0.35;
      tl.connect(tg); tg.connect(g.gain); tl.start(t1 + 0.3); tl.stop(t1 + dur + 0.1);
      bye(tg, t1 + dur + 0.3);
    };
    mkV('sawtooth', 700, 2200, 1500, 0.07, 3.0);
    mkV('square', 350, 1100, 760, 0.028, 3.0, 0.02);
    mkV('sine', 1400, 4400, 3000, 0.03, 3.0, 0.03);
    mkV('sawtooth', 700, 2200, 1500, 0.018, 2.4, 0.45);
    for (let i = 0; i < 26; i++) tone('square', 1300 + ((i * 577) % 3200), 500, 0.025, 0.012, 0.15 + i * 0.1);
    hiss(2.8, 0.06, 'highpass', 3600, 7600, 0.1, 0.8);
    hiss(2.4, 0.05, 'bandpass', 400, 2600, 0.05, 0.9);
    tone('sine', 56, 40, 2.6, 0.08, 0.05);
    INST.kick(ctx.currentTime, 0.6, sfxBus);
  }

  /* ============ Kyogre — "O Despertar do Oceano" ============
   * Cama de som: ondas que quebram (ruído em banda com dois LFOs lentos, que param quando o mar
   * "prende o fôlego"), chuva (ruído agudo) e um ronco grave que cresce. Os marcos são one-shots. */
  let kyoAirNodes = null;
  function kyogreAirStop() {
    if (!kyoAirNodes || !ctx) { kyoAirNodes = null; return; }
    const n = kyoAirNodes;
    kyoAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.sg.gain.setTargetAtTime(0.0001, t, 0.2);
      n.rg.gain.setTargetAtTime(0.0001, t, 0.2);
      n.ug.gain.setTargetAtTime(0.0001, t, 0.2);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s2.stop(); n.s3.stop(); n.l1.stop(); n.l2.stop(); n.o1.stop(); n.o2.stop(); } catch (e2) { /* já parado */ }
      try { [n.sg, n.sm, n.sb, n.rg, n.rb, n.ug, n.ub, n.lg1, n.lg2, n.og].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 800);
  }
  /** surf/rain/rumble: ganhos; swing 0..1: quanto as ondas "respiram" (0 = mar parado). Qualquer < 0 corta. */
  function kyogreAir(surf, rain, rumble, swing) {
    if (!ctx) return;
    if (surf < 0 || rain < 0 || rumble < 0) { kyogreAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { kyogreAirStop(); return; }
    if (!kyoAirNodes) {
      if (surf <= 0.0004 && rain <= 0.0004 && rumble <= 0.0004) return;
      const mkSrc = rate => {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start();
        return s;
      };
      const sg = ctx.createGain(); sg.gain.value = 0.0001; sg.connect(sfxBus);
      const sm = ctx.createGain(); sm.gain.value = 1; sm.connect(sg);
      const sb = ctx.createBiquadFilter(); sb.type = 'bandpass'; sb.frequency.value = 480; sb.Q.value = 0.55; sb.connect(sm);
      const s1 = mkSrc(0.9); s1.connect(sb);
      const rg = ctx.createGain(); rg.gain.value = 0.0001; rg.connect(sfxBus);
      const rb = ctx.createBiquadFilter(); rb.type = 'highpass'; rb.frequency.value = 3400; rb.Q.value = 0.7; rb.connect(rg);
      const s2 = mkSrc(1.07); s2.connect(rb);
      const ug = ctx.createGain(); ug.gain.value = 0.0001; ug.connect(sfxBus);
      const ub = ctx.createBiquadFilter(); ub.type = 'lowpass'; ub.frequency.value = 95; ub.Q.value = 0.8; ub.connect(ug);
      const s3 = mkSrc(0.5); s3.connect(ub);
      const og = ctx.createGain(); og.gain.value = 0.55; og.connect(ug);
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 41; o1.connect(og); o1.start();
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 55.5; o2.connect(og); o2.start();
      const l1 = ctx.createOscillator(); l1.frequency.value = 0.17;
      const lg1 = ctx.createGain(); lg1.gain.value = 0; l1.connect(lg1); lg1.connect(sm.gain); l1.start();
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.29;
      const lg2 = ctx.createGain(); lg2.gain.value = 0; l2.connect(lg2); lg2.connect(sm.gain); l2.start();
      kyoAirNodes = { sg, sm, sb, rg, rb, ug, ub, og, s1, s2, s3, o1, o2, l1, l2, lg1, lg2 };
    }
    const t = ctx.currentTime, n = kyoAirNodes;
    n.sg.gain.setTargetAtTime(Math.max(0.0001, surf), t, 0.4);
    n.rg.gain.setTargetAtTime(Math.max(0.0001, rain), t, 0.5);
    n.ug.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.5);
    const sw = Math.max(0, Math.min(1, swing || 0));
    n.sm.gain.setTargetAtTime(1 - 0.46 * sw, t, 0.5);
    n.lg1.gain.setTargetAtTime(0.34 * sw, t, 0.5);
    n.lg2.gain.setTargetAtTime(0.16 * sw, t, 0.5);
    n.sb.frequency.setTargetAtTime(380 + 260 * (1 - sw * 0.5), t, 0.5);
  }
  /** O mar recua de uma vez: o sopro grave das ondas some e fica um vazio. */
  function kyogreHush() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.6, 0.08, 'lowpass', 1400, 60, 0, 0.9);
    tone('sine', 110, 34, 1.5, 0.09);
    tone('sine', 220, 70, 1.0, 0.025, 0.02);
  }
  /** Tremor no chão: ronco grave com tremolo. */
  function kyogreTremor(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.4, k == null ? 1 : k));
    tone('sine', 44, 30, 1.9, 0.1 * v);
    tone('sine', 66, 41, 1.4, 0.05 * v, 0.1);
    hiss(1.7, 0.07 * v, 'lowpass', 220, 50, 0, 1.2);
    for (let i = 0; i < 5; i++) tone('triangle', 130 + i * 11, 70, 0.1, 0.02 * v, 0.1 + i * 0.22);
  }
  /** Brilho azul que passa pelas marcas: sino de vidro, grave e longo. */
  function kyogreGlint(p) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 392 * (1 + 0.25 * (p == null ? 0.5 : p));
    tone('sine', f, f, 1.3, 0.022);
    tone('sine', f * 1.5, f * 1.5, 1.0, 0.012, 0.03);
    tone('sine', f * 0.5, f * 0.5, 1.6, 0.016, 0.01);
  }
  /** A coluna d'água sobe: ruído que sobe em frequência e um tom que se arrasta para cima. */
  function kyogreColumn() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(4.6, 0.08, 'bandpass', 160, 1500, 0, 0.8);
    hiss(4.0, 0.035, 'highpass', 1500, 5200, 0.6, 0.8);
    tone('sine', 48, 92, 4.4, 0.08);
    tone('triangle', 96, 150, 4.2, 0.025, 0.4);
  }
  /** Passa algo enorme embaixo da plataforma: pressão grave que vai e vem. */
  function kyogreShadow() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 36, 52, 2.8, 0.1);
    tone('sine', 52, 30, 2.6, 0.07, 0.4);
    hiss(3.0, 0.05, 'lowpass', 160, 380, 0, 1.4);
  }
  /** Respingo grande: estrondo de água caindo (k 0.3–1). */
  function kyogreSplash(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.2, k == null ? 1 : k));
    hiss(1.5 + v, 0.18 * v, 'lowpass', 2600, 160, 0, 0.8);
    hiss(2.4, 0.07 * v, 'bandpass', 700, 220, 0.05, 0.7);
    hiss(1.1, 0.05 * v, 'highpass', 5200, 2200, 0, 0.8);
    tone('sine', 90, 30, 1.2, 0.16 * v);
    INST.kick(ctx.currentTime, 0.5 * v, sfxBus);
  }
  /** Kyogre rompe a superfície: água escorrendo e um peso que sobe. */
  function kyogreEmerge() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(4.2, 0.12, 'bandpass', 900, 380, 0, 0.7);
    hiss(3.6, 0.06, 'highpass', 3800, 1800, 0.1, 0.8);
    tone('sine', 52, 78, 3.4, 0.13);
    tone('sine', 104, 156, 3.0, 0.04, 0.2);
  }
  /** Onda que chega: chiado longo que sobe e baixa. */
  function kyogreSurge() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(3.8, 0.12, 'bandpass', 260, 1400, 0, 0.7);
    hiss(3.6, 0.07, 'bandpass', 1800, 500, 0.5, 0.8);
    hiss(2.6, 0.03, 'highpass', 5000, 7400, 0.7, 0.8);
    tone('sine', 62, 38, 3.2, 0.08);
  }
  /** Trovão de tempestade no mar (k 0.4–1): estalo + ronco longo. */
  function kyogreThunder(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.2, k == null ? 1 : k));
    hiss(0.12, 0.12 * v, 'highpass', 2600, 900, 0, 0.8);
    hiss(2.8, 0.2 * v, 'lowpass', 520, 40, 0.06, 0.9);
    hiss(1.8, 0.1 * v, 'lowpass', 280, 36, 0.8, 0.9);
    tone('sine', 52, 26, 2.4, 0.16 * v, 0.05);
  }
  /** Pulso que atravessa o oceano: baque grave e um anel de brilho. */
  function kyogrePulse() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 84, 28, 1.6, 0.2);
    tone('sine', 168, 56, 0.9, 0.05, 0.02);
    INST.kick(ctx.currentTime, 0.55, sfxBus);
    hiss(1.8, 0.06, 'bandpass', 2400, 600, 0.05, 1.2);
    [523.3, 659.3, 784].forEach((f, i) => tone('sine', f, f * 0.99, 1.4, 0.012, 0.08 + i * 0.07));
  }
  /** Arco de água subindo (ou desabando): chiado de massa grande. */
  function kyogreArch(fall) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    if (!fall) {
      hiss(3.2, 0.1, 'bandpass', 200, 1100, 0, 0.7);
      tone('sine', 46, 74, 3.0, 0.1);
    } else {
      hiss(4.4, 0.2, 'lowpass', 3000, 140, 0, 0.8);
      hiss(3.4, 0.07, 'highpass', 4200, 1800, 0.05, 0.8);
      tone('sine', 78, 26, 2.2, 0.18);
      INST.kick(ctx.currentTime, 0.7, sfxBus);
    }
  }
  /** O chamado: voz de baleia colossal. Dois serras levemente desafinados, formante que abre e fecha,
   *  vibrato, sopro e eco longo. k = força (0.6–1). */
  function kyogreCall(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.5, Math.min(1.2, k == null ? 1 : k));
    const t0 = ctx.currentTime, dur = 4.0;
    const out = ctx.createGain(); out.gain.value = 1; out.connect(sfxBus);
    const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.27;
    const fb = ctx.createGain(); fb.gain.value = 0.42;
    const wet = ctx.createGain(); wet.gain.value = 0.38;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 900;
    dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(sfxBus);
    const body = ctx.createGain(); body.connect(out); body.connect(dl);
    const fm = ctx.createBiquadFilter(); fm.type = 'bandpass'; fm.Q.value = 3.2; fm.connect(body);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4; lp.connect(body);
    fm.frequency.setValueAtTime(240, t0);
    fm.frequency.exponentialRampToValueAtTime(760, t0 + 1.1);
    fm.frequency.exponentialRampToValueAtTime(320, t0 + dur);
    lp.frequency.setValueAtTime(300, t0);
    lp.frequency.exponentialRampToValueAtTime(900, t0 + 1.0);
    lp.frequency.exponentialRampToValueAtTime(260, t0 + dur);
    body.gain.setValueAtTime(0.0001, t0);
    body.gain.linearRampToValueAtTime(0.16 * v, t0 + 0.7);
    body.gain.setValueAtTime(0.16 * v, t0 + dur - 1.4);
    body.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    const vib = ctx.createOscillator(); vib.frequency.value = 4.2;
    const mkV = (type, mul, det, tail) => {
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(58 * mul, t0);
      o.frequency.exponentialRampToValueAtTime(118 * mul, t0 + 1.0);
      o.frequency.exponentialRampToValueAtTime(tail * mul, t0 + dur);
      o.detune.value = det;
      const vg = ctx.createGain(); vg.gain.value = 0; vg.gain.setValueAtTime(0, t0 + 0.8); vg.gain.linearRampToValueAtTime(2.4 * mul, t0 + 1.8);
      vib.connect(vg); vg.connect(o.frequency);
      o.connect(fm); o.connect(lp);
      o.start(t0); o.stop(t0 + dur + 0.1);
      bye(vg, t0 + dur + 0.3);
      return o;
    };
    mkV('sawtooth', 1, -7, 76);
    mkV('sawtooth', 1, 8, 76);
    mkV('sine', 0.5, 0, 38);
    mkV('triangle', 1.5, 3, 114);
    vib.start(t0); vib.stop(t0 + dur + 0.1);
    hiss(dur - 0.6, 0.03 * v, 'bandpass', 360, 180, 0.2, 1.4);
    hiss(1.6, 0.05 * v, 'lowpass', 1500, 120, 0, 0.8);
    bye(out, t0 + dur + 3); bye(body, t0 + dur + 3); bye(fm, t0 + dur + 3); bye(lp, t0 + dur + 3);
    bye(dl, t0 + dur + 3); bye(fb, t0 + dur + 3); bye(wet, t0 + dur + 3); bye(dlp, t0 + dur + 3);
  }

  /* ============ Groudon — "O Despertar da Terra" ============
   * Cama de som: ronco grave de rocha (ruído filtrado + dois senos), chiado de calor (banda que sobe)
   * e estalos secos de pedra. `pulse` faz o ronco "respirar" (período ~2,6 s). Os marcos são one-shots. */
  let grdAirNodes = null;
  function groudonAirStop() {
    if (!grdAirNodes || !ctx) { grdAirNodes = null; return; }
    const n = grdAirNodes;
    grdAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.ug.gain.setTargetAtTime(0.0001, t, 0.25);
      n.hg.gain.setTargetAtTime(0.0001, t, 0.25);
      n.cg.gain.setTargetAtTime(0.0001, t, 0.25);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s2.stop(); n.s3.stop(); n.o1.stop(); n.o2.stop(); n.l1.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { [n.ug, n.ub, n.hg, n.hb, n.cg, n.cb, n.og, n.lg, n.cm].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 900);
  }
  /** rumble/heat/grit: ganhos; pulse 0..1: quanto o ronco respira. Qualquer < 0 corta. */
  function groudonAir(rumble, heat, grit, pulse) {
    if (!ctx) return;
    if (rumble < 0 || heat < 0 || grit < 0) { groudonAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { groudonAirStop(); return; }
    if (!grdAirNodes) {
      if (rumble <= 0.0004 && heat <= 0.0004 && grit <= 0.0004) return;
      const mkSrc = rate => {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start();
        return s;
      };
      const ug = ctx.createGain(); ug.gain.value = 0.0001; ug.connect(sfxBus);
      const ub = ctx.createBiquadFilter(); ub.type = 'lowpass'; ub.frequency.value = 85; ub.Q.value = 1.1; ub.connect(ug);
      const s1 = mkSrc(0.45); s1.connect(ub);
      const og = ctx.createGain(); og.gain.value = 0.6; og.connect(ug);
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 34; o1.connect(og); o1.start();
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 51.5; o2.connect(og); o2.start();
      const hg = ctx.createGain(); hg.gain.value = 0.0001; hg.connect(sfxBus);
      const hb = ctx.createBiquadFilter(); hb.type = 'bandpass'; hb.frequency.value = 520; hb.Q.value = 0.5; hb.connect(hg);
      const s2 = mkSrc(0.8); s2.connect(hb);
      const cg = ctx.createGain(); cg.gain.value = 0.0001; cg.connect(sfxBus);
      const cb = ctx.createBiquadFilter(); cb.type = 'highpass'; cb.frequency.value = 2600; cb.Q.value = 0.8; cb.connect(cg);
      const cm = ctx.createGain(); cm.gain.value = 0.5; cm.connect(cb);
      const s3 = mkSrc(1.3); s3.connect(cm);
      // estalos: o ruído agudo é cortado por uma onda quadrada lenta e irregular
      const l2 = ctx.createOscillator(); l2.type = 'square'; l2.frequency.value = 6.3;
      const l2g = ctx.createGain(); l2g.gain.value = 0.5; l2.connect(l2g); l2g.connect(cm.gain); l2.start();
      const l1 = ctx.createOscillator(); l1.frequency.value = 0.385;
      const lg = ctx.createGain(); lg.gain.value = 0; l1.connect(lg); lg.connect(ug.gain); l1.start();
      grdAirNodes = { ug, ub, og, o1, o2, s1, s2, s3, hg, hb, cg, cb, cm, l1, l2, lg, l2g };
    }
    const t = ctx.currentTime, n = grdAirNodes;
    const p = Math.max(0, Math.min(1, pulse || 0));
    n.ug.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.45);
    n.hg.gain.setTargetAtTime(Math.max(0.0001, heat), t, 0.6);
    n.cg.gain.setTargetAtTime(Math.max(0.0001, grit), t, 0.3);
    n.lg.gain.setTargetAtTime(rumble * 0.45 * p, t, 0.5);
    n.hb.frequency.setTargetAtTime(420 + 900 * Math.min(1, heat * 14), t, 0.8);
  }
  /** Pedrinha rolando no basalto: cliques que se espaçam e perdem força; o último é seco e pára. */
  function groudonPebble() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    let at = 0;
    for (let i = 0; i < 17; i++) {
      const k = 1 - i / 17;
      const f = 1400 + ((i * 631) % 1100) - i * 40;
      tone('triangle', f, f * 0.45, 0.035, 0.03 * (0.35 + k), at);
      hiss(0.03, 0.025 * (0.3 + k), 'bandpass', 2400 + ((i * 337) % 1600), 900, at, 2);
      at += 0.07 + i * 0.016 + ((i * 53) % 7) * 0.004;
    }
    tone('sine', 190, 120, 0.12, 0.03, at);
    hiss(0.08, 0.03, 'lowpass', 1800, 400, at, 1);
  }
  /** Tremor no chão: ronco grave com estalos de poeira caindo (k 0.3–1.4). */
  function groudonTremor(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.5, k == null ? 1 : k));
    tone('sine', 46, 27, 2.3, 0.13 * v);
    tone('sine', 70, 38, 1.7, 0.06 * v, 0.06);
    hiss(2.0, 0.09 * v, 'lowpass', 240, 46, 0, 1.2);
    INST.kick(ctx.currentTime, 0.35 * v, sfxBus);
    for (let i = 0; i < 7; i++) tone('triangle', 160 + i * 17, 70, 0.08, 0.016 * v, 0.1 + i * 0.19 + (i % 2) * 0.05);
    hiss(1.6, 0.02 * v, 'highpass', 3600, 1800, 0.2, 0.7);
  }
  /** Estalo seco de pedra rachando (k 0.4–1). */
  function groudonCrack(k, at = 0) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.2, k == null ? 1 : k));
    hiss(0.07, 0.11 * v, 'highpass', 3200, 1200, at, 0.9);
    tone('square', 220, 55, 0.09, 0.035 * v, at + 0.01);
    hiss(0.32, 0.07 * v, 'lowpass', 900, 90, at + 0.03, 1);
  }
  /** Placa de basalto raspando: grave longo e áspero. */
  function groudonShift() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.4, 0.11, 'bandpass', 170, 110, 0, 1.8);
    hiss(2.0, 0.05, 'bandpass', 700, 380, 0.1, 2.2);
    tone('sawtooth', 52, 38, 2.2, 0.045);
    tone('sine', 41, 30, 2.4, 0.08);
    for (let i = 0; i < 5; i++) groudonCrack(0.4 + i * 0.08, 0.2 + i * 0.37 + (i % 2) * 0.1);
  }
  /** Clarão vermelho de baixo: sopro quente e um baque. */
  function groudonFlash() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.8, 0.15, 'lowpass', 3400, 180, 0, 0.8);
    hiss(2.6, 0.05, 'bandpass', 1100, 520, 0.05, 0.7);
    tone('sine', 74, 26, 1.9, 0.2);
    tone('sine', 930, 700, 1.4, 0.012, 0.03);
    INST.kick(ctx.currentTime, 0.8, sfxBus);
  }
  /** Groudon sobe: pressão que cresce devagar, pedra raspando e água de calor. */
  function groudonRise() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(5.4, 0.11, 'bandpass', 130, 250, 0, 0.9);
    hiss(5.0, 0.05, 'bandpass', 900, 380, 0.4, 1.2);
    tone('sine', 34, 62, 5.2, 0.15);
    tone('sawtooth', 52, 80, 5.0, 0.03, 0.2);
    tone('triangle', 104, 160, 4.6, 0.014, 0.6);
  }
  /** Pedras caindo ao redor (k 0.4–1). */
  function groudonDebris(k, at = 0) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.2, k == null ? 1 : k));
    tone('sine', 120, 46, 0.3, 0.1 * v, at);
    hiss(0.5, 0.1 * v, 'lowpass', 2200, 160, at, 0.9);
    tone('triangle', 330, 120, 0.12, 0.03 * v, at + 0.05);
    hiss(0.3, 0.03 * v, 'highpass', 3600, 1800, at + 0.04, 0.8);
  }
  /** O pisão: baque enorme, o chão inteiro responde. */
  function groudonStomp() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 78, 22, 2.4, 0.3);
    tone('sine', 150, 46, 1.0, 0.1);
    INST.kick(ctx.currentTime, 1.0, sfxBus);
    INST.kick(ctx.currentTime + 0.1, 0.7, sfxBus);
    hiss(2.6, 0.24, 'lowpass', 2600, 70, 0, 0.8);
    hiss(1.0, 0.06, 'bandpass', 1900, 520, 0.05, 0.8);
    for (let i = 0; i < 6; i++) groudonDebris(0.35, 0.3 + i * 0.22 + (i % 2) * 0.07);
  }
  /** O rugido: serras desafinadas distorcidas, formante que abre, rosnado (AM ~28 Hz), sopro e eco curto. */
  function groudonRoar(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.5, Math.min(1.25, k == null ? 1 : k));
    const t0 = ctx.currentTime, dur = k != null && k < 0.7 ? 1.8 : 3.4;
    const out = ctx.createGain(); out.gain.value = 1; out.connect(sfxBus);
    const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.19;
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 700;
    dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(sfxBus);
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 3.2); }
    const ws = ctx.createWaveShaper(); ws.curve = curve;
    const body = ctx.createGain(); ws.connect(body); body.connect(out); body.connect(dl);
    const fm = ctx.createBiquadFilter(); fm.type = 'bandpass'; fm.Q.value = 2.6; fm.connect(ws);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.connect(ws);
    fm.frequency.setValueAtTime(180, t0);
    fm.frequency.exponentialRampToValueAtTime(620, t0 + 0.9);
    fm.frequency.exponentialRampToValueAtTime(260, t0 + dur);
    lp.frequency.setValueAtTime(240, t0);
    lp.frequency.exponentialRampToValueAtTime(1100, t0 + 0.7);
    lp.frequency.exponentialRampToValueAtTime(220, t0 + dur);
    body.gain.setValueAtTime(0.0001, t0);
    body.gain.linearRampToValueAtTime(0.14 * v, t0 + 0.45);
    body.gain.setValueAtTime(0.14 * v, t0 + dur - 1.3);
    body.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    const gr = ctx.createOscillator(); gr.frequency.value = 27 + (v > 1 ? 2 : 0);   // rosnado
    const mkV = (type, mul, det, tail, gl) => {
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(48 * mul, t0);
      o.frequency.exponentialRampToValueAtTime(96 * mul, t0 + 0.8);
      o.frequency.exponentialRampToValueAtTime(tail * mul, t0 + dur);
      o.detune.value = det;
      const ag = ctx.createGain(); ag.gain.value = 0.7;
      const gg = ctx.createGain(); gg.gain.value = gl; gr.connect(gg); gg.connect(ag.gain);
      o.connect(ag); ag.connect(fm); ag.connect(lp);
      o.start(t0); o.stop(t0 + dur + 0.1);
      bye(ag, t0 + dur + 0.3); bye(gg, t0 + dur + 0.3);
    };
    mkV('sawtooth', 1, -9, 58, 0.28);
    mkV('sawtooth', 1, 10, 58, 0.28);
    mkV('square', 0.5, 0, 30, 0.2);
    mkV('sawtooth', 1.5, 4, 88, 0.3);
    gr.start(t0); gr.stop(t0 + dur + 0.1);
    hiss(dur - 0.4, 0.06 * v, 'bandpass', 480, 200, 0.05, 1.1);
    hiss(1.4, 0.09 * v, 'lowpass', 2000, 120, 0, 0.8);
    tone('sine', 40, 28, dur, 0.1 * v);
    INST.kick(t0, 0.55 * v, sfxBus);
    for (const n of [out, body, fm, lp, dl, fb, wet, dlp, ws]) bye(n, t0 + dur + 3);
    bye(gr, t0 + dur + 0.3);
  }
  /** O feixe de luz quente rompe as nuvens: acorde suave que abre e um sopro de ar. */
  function groudonBeam() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [110, 165, 220, 277.2].forEach((f, i) => {
      const t0 = ctx.currentTime + i * 0.25, dur = 4.6;
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t0 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.018 / (1 + i * 0.4), t0 + 2.4);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      osc(i % 2 ? 'triangle' : 'sine', f, t0, t0 + dur, g);
    });
    hiss(4.0, 0.035, 'bandpass', 700, 1700, 0.2, 0.6);
  }
  /** Garra no chão: raspão + trilha de estalos que corre pelo anel (dura ~2 s). */
  function groudonClaw() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.55, 0.14, 'bandpass', 800, 2600, 0, 1.4);
    tone('sawtooth', 170, 48, 0.38, 0.06);
    tone('sine', 70, 28, 1.3, 0.2, 0.06);
    INST.kick(ctx.currentTime + 0.05, 0.8, sfxBus);
    hiss(2.2, 0.08, 'bandpass', 900, 200, 0.2, 0.9);
    for (let i = 0; i < 14; i++) groudonCrack(0.35 + 0.03 * (i % 4), 0.25 + i * 0.14);
  }
  /** Bloco que se solta da formação e cai (peso + poeira). */
  function groudonChunk() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.4, 0.07, 'highpass', 3000, 1400, 0, 0.9);       // lasca
    tone('sine', 96, 30, 0.9, 0.2, 0.5);
    hiss(1.2, 0.14, 'lowpass', 2200, 100, 0.5, 0.9);
    INST.kick(ctx.currentTime + 0.5, 0.7, sfxBus);
    tone('triangle', 300, 100, 0.14, 0.03, 0.62);
  }
  /** Respiração fundo: expira grave e quente. */
  function groudonBreath() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.9, 0.07, 'bandpass', 340, 150, 0, 0.9);
    tone('sine', 58, 42, 1.9, 0.05);
    hiss(1.2, 0.02, 'highpass', 2800, 1600, 0.2, 0.7);
  }
  /** Última onda de calor: chiado largo que sobe e o chão a vibrar. */
  function groudonWave() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.6, 0.11, 'bandpass', 420, 1900, 0, 0.7);
    hiss(2.2, 0.04, 'highpass', 4200, 6800, 0.3, 0.8);
    tone('sine', 60, 96, 2.4, 0.09);
  }
  /** Percussão grave da luta que começa: taikos de pedra. */
  function groudonDrums() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [0, 0.3, 0.6, 1.2].forEach((d, i) => {
      INST.kick(ctx.currentTime + d, 1.2 - i * 0.1, sfxBus);
      tone('sine', 98 - i * 6, 40, 0.5, 0.12, d);
      hiss(0.25, 0.05, 'lowpass', 1400, 200, d, 0.9);
    });
  }

  /* ============ Regirock — "O Guardião das Ruínas" ============
   * Cama de som: ronco de rocha dentro das paredes, zumbido ressonante de pedra (três senos em quinta)
   * e areia fina soprando. Os marcos são one-shots: grão de areia, glifos que acendem, rumor atrás das
   * paredes, pedras que se encaixam, pedra raspando, o pisão e o rugido de rochas se atritando. */
  let rgAirNodes = null;
  function regirockAirStop() {
    if (!rgAirNodes || !ctx) { rgAirNodes = null; return; }
    const n = rgAirNodes;
    rgAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.ug.gain.setTargetAtTime(0.0001, t, 0.25);
      n.hg.gain.setTargetAtTime(0.0001, t, 0.25);
      n.cg.gain.setTargetAtTime(0.0001, t, 0.25);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s3.stop(); n.o1.stop(); n.o2.stop(); n.h1.stop(); n.h2.stop(); n.h3.stop(); n.l1.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { [n.ug, n.ub, n.hg, n.cg, n.cb, n.og, n.lg, n.l2g, n.hm].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 900);
  }
  /** rumble/hum/grit: ganhos; pulse 0..1: quanto o ronco respira. Qualquer < 0 corta. */
  function regirockAir(rumble, hum, grit, pulse) {
    if (!ctx) return;
    if (rumble < 0 || hum < 0 || grit < 0) { regirockAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { regirockAirStop(); return; }
    if (!rgAirNodes) {
      if (rumble <= 0.0004 && hum <= 0.0004 && grit <= 0.0004) return;
      const mkSrc = rate => {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start();
        return s;
      };
      const ug = ctx.createGain(); ug.gain.value = 0.0001; ug.connect(sfxBus);
      const ub = ctx.createBiquadFilter(); ub.type = 'lowpass'; ub.frequency.value = 95; ub.Q.value = 1.2; ub.connect(ug);
      const s1 = mkSrc(0.4); s1.connect(ub);
      const og = ctx.createGain(); og.gain.value = 0.55; og.connect(ug);
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 36; o1.connect(og); o1.start();
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 54.3; o2.connect(og); o2.start();
      // zumbido de pedra: três parciais com tremolo lento
      const hg = ctx.createGain(); hg.gain.value = 0.0001; hg.connect(sfxBus);
      const hm = ctx.createGain(); hm.gain.value = 0.7; hm.connect(hg);
      const mkH = f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(hm); o.start(); return o; };
      const h1 = mkH(98), h2 = mkH(147.3), h3 = mkH(196.4);
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.27;
      const l2g = ctx.createGain(); l2g.gain.value = 0.35; l2.connect(l2g); l2g.connect(hm.gain); l2.start();
      // areia fina soprando
      const cg = ctx.createGain(); cg.gain.value = 0.0001; cg.connect(sfxBus);
      const cb = ctx.createBiquadFilter(); cb.type = 'highpass'; cb.frequency.value = 3400; cb.Q.value = 0.7; cb.connect(cg);
      const s3 = mkSrc(1.2); s3.connect(cb);
      const l1 = ctx.createOscillator(); l1.frequency.value = 0.34;
      const lg = ctx.createGain(); lg.gain.value = 0; l1.connect(lg); lg.connect(ug.gain); l1.start();
      rgAirNodes = { ug, ub, og, o1, o2, s1, s3, hg, hm, h1, h2, h3, l1, l2, lg, l2g, cg, cb };
    }
    const t = ctx.currentTime, n = rgAirNodes;
    const p = Math.max(0, Math.min(1, pulse || 0));
    n.ug.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.45);
    n.hg.gain.setTargetAtTime(Math.max(0.0001, hum), t, 0.7);
    n.cg.gain.setTargetAtTime(Math.max(0.0001, grit), t, 0.3);
    n.lg.gain.setTargetAtTime(rumble * 0.45 * p, t, 0.5);
    n.cb.frequency.setTargetAtTime(2600 + 1500 * Math.min(1, grit * 20), t, 0.8);
  }
  /** Grão de areia caindo no escuro: chiado fino que sobe e o clique seco no disco. */
  function regirockSand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.8, 0.014, 'highpass', 6800, 3600, 0, 1.1);
    tone('triangle', 2900, 1900, 0.05, 0.03, 0.8);
    hiss(0.05, 0.03, 'bandpass', 3400, 2400, 0.8, 2);
    tone('sine', 520, 380, 0.2, 0.02, 0.8);
  }
  /** O grão rola pelo sulco: cliques secos que se espaçam e perdem força; o último é o mais fraco. */
  function regirockRoll() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    let at = 0;
    for (let i = 0; i < 22; i++) {
      const k = 1 - i / 22;
      const f = 2100 + ((i * 487) % 1500) - i * 30;
      tone('triangle', f, f * 0.55, 0.028, 0.026 * (0.35 + k), at);
      hiss(0.03, 0.02 * (0.3 + k), 'bandpass', 3000 + ((i * 331) % 1400), 900, at, 2);
      at += 0.055 + i * 0.012 + ((i * 53) % 7) * 0.003;
    }
    hiss(at, 0.01, 'bandpass', 1700, 800, 0, 1.2);
  }
  /** Um glifo acende: estalo de brasa e ressonância de pedra (k = grau da escala). */
  function regirockGlyph(k, at = 0) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const sc = [1, 1.125, 1.25, 1.5, 1.667, 2][((k | 0) % 6 + 6) % 6];
    const f = 392 * sc;
    tone('sine', f, f, 1.1, 0.045, at);
    tone('sine', f * 2.01, f * 2.01, 0.6, 0.016, at + 0.01);
    tone('triangle', f * 0.5, f * 0.5, 0.9, 0.02, at);
    hiss(0.3, 0.03, 'bandpass', 4200, 1800, at, 1.2);
    hiss(0.7, 0.025, 'lowpass', 900, 160, at, 0.9);
    for (let i = 0; i < 4; i++) tone('square', 1800 + i * 330, 900, 0.015, 0.008, at + 0.04 + i * 0.07 + (i % 2) * 0.03);
  }
  /** A luz percorre o anel externo: varredura lenta e zumbido que sobe (~4 s). */
  function regirockSweep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(4.2, 0.035, 'bandpass', 300, 1500, 0, 1.2);
    hiss(3.8, 0.014, 'highpass', 3600, 6200, 0.2, 0.7);
    [98, 147, 196, 247].forEach((f, i) => {
      const t0 = ctx.currentTime + i * 0.45, dur = 3.8;
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t0 + dur + 0.3);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.02 / (1 + i * 0.35), t0 + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      const o = osc(i % 2 ? 'triangle' : 'sine', f, t0, t0 + dur, g);
      o.frequency.exponentialRampToValueAtTime(f * 1.12, t0 + dur);
    });
  }
  /** Rumor grave atrás das paredes: um estrondo longe e o eco que volta duas vezes (k 0.4–1.2). */
  function regirockRumble(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.3, k == null ? 1 : k));
    [[0, 1], [0.52, 0.5], [1.1, 0.26]].forEach(([d, m]) => {
      tone('sine', 44, 26, 2.0, 0.17 * v * m, d);
      tone('sine', 66, 38, 1.5, 0.06 * v * m, d + 0.05);
      hiss(1.8, 0.1 * v * m, 'lowpass', 170, 44, d, 1.2);
      if (d === 0) INST.kick(ctx.currentTime, 0.4 * v, sfxBus);
    });
    for (let i = 0; i < 9; i++) tone('triangle', 200 + i * 23, 90, 0.06, 0.012 * v, 0.2 + i * 0.21 + (i % 2) * 0.06);
    hiss(2.0, 0.018 * v, 'highpass', 3800, 2000, 0.3, 0.7);
  }
  /** Pedrinha de nicho: cai da prateleira, bate e quica uma vez. */
  function regirockPebble(k, at = 0) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.4, Math.min(1.2, k == null ? 1 : k));
    const f = 1500 + (((k || 1) * 977) % 700);
    tone('triangle', f, f * 0.45, 0.05, 0.05 * v, at + 0.52);
    hiss(0.12, 0.05 * v, 'bandpass', 2600, 900, at + 0.52, 1.4);
    tone('sine', 210, 120, 0.12, 0.05 * v, at + 0.53);
    tone('triangle', f * 1.1, f * 0.5, 0.04, 0.026 * v, at + 0.82);
    hiss(0.35, 0.02 * v, 'highpass', 3600, 1600, at + 0.56, 0.9);
  }
  /** Pedra raspando em pedra: grave áspero que gagueja (dur em segundos). */
  function regirockGrind(dur, k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.4, k == null ? 1 : k)), d = Math.max(0.4, dur || 2);
    const t0 = ctx.currentTime;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.1 * v, t0 + Math.min(0.5, d * 0.3));
    g.gain.setValueAtTime(0.1 * v, t0 + Math.max(0.1, d - 0.6)); g.gain.exponentialRampToValueAtTime(0.0005, t0 + d);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2;
    bp.frequency.setValueAtTime(150, t0); bp.frequency.exponentialRampToValueAtTime(260, t0 + d);
    const am = ctx.createGain(); am.gain.value = 0.55;
    const lf = ctx.createOscillator(); lf.type = 'square'; lf.frequency.value = 9 + 3 * v;
    const lg = ctx.createGain(); lg.gain.value = 0.45; lf.connect(lg); lg.connect(am.gain); lf.start(t0); lf.stop(t0 + d + 0.1);
    noise(t0, d, bp); bp.connect(am); am.connect(g); g.connect(sfxBus);
    [lf, lg, am, bp, g].forEach(n => bye(n, t0 + d + 0.4));
    tone('sawtooth', 52, 38, d, 0.03 * v);
    tone('sine', 41, 30, d, 0.07 * v);
    hiss(d, 0.02 * v, 'bandpass', 700, 380, 0.1, 2);
    for (let i = 0; i < Math.floor(d * 2.2); i++) tone('triangle', 240 + (i * 53) % 130, 110, 0.05, 0.012 * v, 0.15 + i * (d / (d * 2.2)) + (i % 2) * 0.05);
  }
  /** Pedra que se encaixa: toque seco e curto (k varia o tom). */
  function regirockFit(k, at = 0) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.3, k == null ? 1 : k));
    tone('sine', 190, 72, 0.16, 0.13 * v, at);
    hiss(0.07, 0.08 * v, 'bandpass', 2300 + ((v * 977) % 700), 1100, at, 1.2);
    tone('triangle', 540, 270, 0.05, 0.03 * v, at + 0.005);
    hiss(0.2, 0.03 * v, 'lowpass', 1200, 200, at + 0.02, 0.9);
  }
  /** A fenda se abre: grinding longo, estrondo e o ar sendo puxado para dentro. */
  function regirockOpen() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    regirockGrind(3.0, 1.2);
    tone('sine', 40, 24, 2.4, 0.22);
    INST.kick(ctx.currentTime + 0.05, 0.8, sfxBus);
    hiss(2.6, 0.1, 'lowpass', 200, 1800, 0.1, 0.8);
    hiss(1.4, 0.03, 'highpass', 3400, 1500, 0.2, 0.8);
    for (let i = 0; i < 7; i++) regirockFit(0.6 + (i % 3) * 0.15, 0.3 + i * 0.33);
  }
  /** As peças sobem da fenda: pressão que cresce e pedrinhas batendo (~5 s). */
  function regirockRise() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(5.6, 0.07, 'bandpass', 110, 260, 0, 0.9);
    tone('sine', 36, 62, 5.4, 0.1);
    tone('sawtooth', 52, 76, 5.0, 0.02, 0.2);
    tone('triangle', 98, 147, 4.6, 0.012, 0.6);
  }
  /** Última pedra no ombro: encaixe maior e uma ressonância que dura. */
  function regirockLock() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    regirockFit(1.25, 0);
    clank(660, 1.3, 0.04, 0.02);
    clank(990, 0.9, 0.02, 0.05);
    tone('sine', 58, 30, 1.2, 0.13);
    hiss(1.0, 0.04, 'lowpass', 1600, 160, 0.03, 0.9);
  }
  /** Um ponto do rosto pisca (i = 0..6, em ordem de acendimento). */
  function regirockDot(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 440 * [1, 1.125, 1.25, 1.5, 1.667, 1.875, 2][Math.max(0, Math.min(6, i | 0))];
    tone('sine', f, f * 0.99, 0.26, 0.04);
    tone('triangle', f * 2, f * 2, 0.12, 0.01, 0.01);
    hiss(0.05, 0.015, 'highpass', 5000, 3000, 0, 1);
  }
  /** Todos os pontos acendem juntos: acorde quente e um pulso grave. */
  function regirockEyes() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [262, 392, 523, 659].forEach((f, i) => tone(i % 2 ? 'triangle' : 'sine', f, f, 1.8, 0.03 / (1 + i * 0.25), i * 0.03));
    tone('sine', 65, 55, 1.4, 0.12);
    INST.kick(ctx.currentTime, 0.5, sfxBus);
    hiss(1.2, 0.02, 'highpass', 4200, 2200, 0, 0.8);
  }
  /** O braço se conserta: lasca que solta, pedra que desliza e o encaixe com um brilho curto. */
  function regirockSwap() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.2, 0.07, 'highpass', 3200, 1500, 0, 0.9);
    tone('triangle', 360, 140, 0.1, 0.04, 0.02);
    hiss(0.55, 0.05, 'bandpass', 900, 320, 0.25, 1.6);
    tone('sine', 110, 90, 0.5, 0.03, 0.25);
    regirockFit(1.0, 0.8);
    tone('sine', 1320, 1300, 0.6, 0.024, 0.82);
    tone('sine', 1980, 1960, 0.4, 0.01, 0.84);
    tone('sine', 100, 50, 0.3, 0.06, 0.95);          // o antigo bate no chão
    hiss(0.35, 0.04, 'lowpass', 2000, 300, 0.95, 0.9);
  }
  /** O pisão: baque enorme e os três anéis respondendo em sequência. */
  function regirockStomp() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 74, 22, 2.3, 0.3);
    tone('sine', 150, 46, 1.0, 0.1);
    INST.kick(ctx.currentTime, 1.0, sfxBus);
    INST.kick(ctx.currentTime + 0.1, 0.7, sfxBus);
    hiss(2.4, 0.2, 'lowpass', 2400, 70, 0, 0.8);
    hiss(1.0, 0.05, 'bandpass', 1900, 520, 0.05, 0.8);
    [523, 659, 784].forEach((f, i) => { tone('sine', f, f * 0.995, 1.0, 0.035, 0.14 + i * 0.26); clank(f * 0.5, 0.8, 0.012, 0.14 + i * 0.26); });
    hiss(2.6, 0.04, 'highpass', 3000, 1400, 0.5, 0.7);
    for (let i = 0; i < 5; i++) regirockFit(0.4, 0.5 + i * 0.27 + (i % 2) * 0.06);
  }
  /** O rugido: rochas imensas se atritando; formante grave que abre, rosnado em grânulos e eco curto. */
  function regirockRoar(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.5, Math.min(1.25, k == null ? 1 : k));
    const t0 = ctx.currentTime, dur = 3.1;
    const out = ctx.createGain(); out.gain.value = 1; out.connect(sfxBus);
    const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.34;
    const wet = ctx.createGain(); wet.gain.value = 0.28;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 600;
    dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(sfxBus);
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 2.6); }
    const ws = ctx.createWaveShaper(); ws.curve = curve;
    const body = ctx.createGain(); ws.connect(body); body.connect(out); body.connect(dl);
    const fm = ctx.createBiquadFilter(); fm.type = 'bandpass'; fm.Q.value = 2.2; fm.connect(ws);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1; lp.connect(ws);
    fm.frequency.setValueAtTime(140, t0); fm.frequency.exponentialRampToValueAtTime(420, t0 + 1.0); fm.frequency.exponentialRampToValueAtTime(190, t0 + dur);
    lp.frequency.setValueAtTime(200, t0); lp.frequency.exponentialRampToValueAtTime(800, t0 + 0.8); lp.frequency.exponentialRampToValueAtTime(180, t0 + dur);
    body.gain.setValueAtTime(0.0001, t0);
    body.gain.linearRampToValueAtTime(0.14 * v, t0 + 0.5);
    body.gain.setValueAtTime(0.14 * v, t0 + dur - 1.2);
    body.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    const gr = ctx.createOscillator(); gr.type = 'square'; gr.frequency.value = 21;           // rosnado granulado
    const mkV = (type, mul, det, tail, gl) => {
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(40 * mul, t0);
      o.frequency.exponentialRampToValueAtTime(74 * mul, t0 + 0.9);
      o.frequency.exponentialRampToValueAtTime(tail * mul, t0 + dur);
      o.detune.value = det;
      const ag = ctx.createGain(); ag.gain.value = 0.7;
      const gg = ctx.createGain(); gg.gain.value = gl; gr.connect(gg); gg.connect(ag.gain);
      o.connect(ag); ag.connect(fm); ag.connect(lp);
      o.start(t0); o.stop(t0 + dur + 0.1);
      bye(ag, t0 + dur + 0.3); bye(gg, t0 + dur + 0.3);
    };
    mkV('sawtooth', 1, -11, 46, 0.34);
    mkV('sawtooth', 1, 13, 46, 0.34);
    mkV('square', 0.5, 0, 24, 0.24);
    mkV('triangle', 2, 5, 90, 0.3);
    gr.start(t0); gr.stop(t0 + dur + 0.1);
    hiss(dur - 0.3, 0.07 * v, 'bandpass', 300, 150, 0.05, 2.4);
    hiss(1.5, 0.08 * v, 'lowpass', 1500, 100, 0, 0.8);
    tone('sine', 36, 26, dur, 0.1 * v);
    INST.kick(t0, 0.5 * v, sfxBus);
    for (let i = 0; i < 10; i++) regirockFit(0.3 + (i % 3) * 0.12, 0.5 + i * 0.24 + (i % 2) * 0.07);
    for (const n of [out, body, fm, lp, dl, fb, wet, dlp, ws]) bye(n, t0 + dur + 3);
    bye(gr, t0 + dur + 0.3);
  }
  /** As inscrições se apagam: tom que desce e o sopro que esvazia. */
  function regirockOut() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 880, 220, 2.4, 0.024);
    tone('triangle', 440, 110, 2.4, 0.015, 0.1);
    hiss(2.4, 0.03, 'lowpass', 3000, 200, 0, 0.8);
  }
  /** Poeira que cai: sopro longo e fino. */
  function regirockDust() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(2.6, 0.035, 'highpass', 3000, 1500, 0, 0.8);
    hiss(2.0, 0.02, 'bandpass', 1400, 700, 0.1, 0.9);
  }
  /** O passo pesado final. */
  function regirockStep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 82, 28, 0.9, 0.22);
    INST.kick(ctx.currentTime, 0.9, sfxBus);
    hiss(0.9, 0.12, 'lowpass', 1800, 90, 0, 0.8);
    regirockFit(1.2, 0.04);
  }
  /** Percussão lenta da luta que começa, com pedra rangendo. */
  function regirockDrums() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [0, 0.75, 1.5, 2.6].forEach((d, i) => {
      INST.kick(ctx.currentTime + d, 1.2 - i * 0.1, sfxBus);
      tone('sine', 92 - i * 6, 38, 0.6, 0.12, d);
      hiss(0.35, 0.05, 'lowpass', 1300, 180, d, 0.9);
    });
    hiss(3.2, 0.03, 'bandpass', 220, 140, 0.2, 2);
  }

  /* ============ Regice — "O Silêncio Congelado" ============
   * Cama de som: vento que uiva pela fresta (some até o silêncio), zumbido grave de caverna e um brilho
   * agudo de vidro. Os marcos são one-shots: respiração, cristais que acendem, estalos de gelo que racha,
   * pulsos de luz, fragmentos que flutuam e caem, o tremor, a neve que desliza, as cunhas que raspam, os
   * pontos do rosto como sinos de vidro, os cristais soando juntos e a harmônica de taças. */
  let rcAirNodes = null;
  function regiceAirStop() {
    if (!rcAirNodes || !ctx) { rcAirNodes = null; return; }
    const n = rcAirNodes;
    rcAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.wg.gain.setTargetAtTime(0.0001, t, 0.25);
      n.dg.gain.setTargetAtTime(0.0001, t, 0.25);
      n.sg.gain.setTargetAtTime(0.0001, t, 0.25);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s2.stop(); n.d1.stop(); n.d2.stop(); n.h1.stop(); n.h2.stop(); n.h3.stop(); n.l1.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { [n.wg, n.wb, n.wb2, n.dg, n.sg, n.sm, n.lg, n.l2g].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 900);
  }
  /** wind/drone/shim: ganhos. Qualquer < 0 corta. */
  function regiceAir(wind, drone, shim) {
    if (!ctx) return;
    if (wind < 0 || drone < 0 || shim < 0) { regiceAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { regiceAirStop(); return; }
    if (!rcAirNodes) {
      if (wind <= 0.0004 && drone <= 0.0004 && shim <= 0.0004) return;
      const mkSrc = rate => {
        const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true; s2.playbackRate.value = rate; s2.start();
        return s2;
      };
      // vento: ruído em banda que uiva (frequência modulada devagar) e um sopro agudo por cima
      const wg = ctx.createGain(); wg.gain.value = 0.0001; wg.connect(sfxBus);
      const wb = ctx.createBiquadFilter(); wb.type = 'bandpass'; wb.frequency.value = 520; wb.Q.value = 1.3; wb.connect(wg);
      const s1 = mkSrc(0.55); s1.connect(wb);
      const wb2 = ctx.createBiquadFilter(); wb2.type = 'highpass'; wb2.frequency.value = 3600; wb2.Q.value = 0.6;
      const w2g = ctx.createGain(); w2g.gain.value = 0.18; wb2.connect(w2g); w2g.connect(wg);
      const s2 = mkSrc(1.1); s2.connect(wb2);
      const l1 = ctx.createOscillator(); l1.frequency.value = 0.21;
      const lg = ctx.createGain(); lg.gain.value = 210; l1.connect(lg); lg.connect(wb.frequency); l1.start();
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.13;
      const l2g = ctx.createGain(); l2g.gain.value = 0.35; l2.connect(l2g); l2g.connect(wg.gain); l2.start();
      // zumbido de caverna
      const dg = ctx.createGain(); dg.gain.value = 0.0001; dg.connect(sfxBus);
      const d1 = ctx.createOscillator(); d1.type = 'sine'; d1.frequency.value = 55; d1.connect(dg); d1.start();
      const d2 = ctx.createOscillator(); d2.type = 'sine'; d2.frequency.value = 82.6; d2.connect(dg); d2.start();
      // brilho de vidro
      const sg = ctx.createGain(); sg.gain.value = 0.0001; sg.connect(sfxBus);
      const sm = ctx.createGain(); sm.gain.value = 0.7; sm.connect(sg);
      const mkH = f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(sm); o.start(); return o; };
      const h1 = mkH(1568), h2 = mkH(2349), h3 = mkH(3136.6);
      rcAirNodes = { wg, wb, wb2, s1, s2, l1, l2, lg, l2g, dg, d1, d2, sg, sm, h1, h2, h3 };
    }
    const t = ctx.currentTime, n = rcAirNodes;
    n.wg.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.5);
    n.dg.gain.setTargetAtTime(Math.max(0.0001, drone), t, 0.7);
    n.sg.gain.setTargetAtTime(Math.max(0.0001, shim), t, 0.5);
    n.wb.frequency.setTargetAtTime(480 + Math.min(1, wind * 25) * 520, t, 0.8);
  }
  /** Sino de vidro: parciais inarmônicos em pares levemente desafinados (brilho que bate). */
  function glass(f, dur, vol, at = 0) {
    const t = ctx.currentTime + at;
    [[1, 1], [2.32, 0.34], [4.19, 0.14], [6.4, 0.06]].forEach(([r, m], i) => {
      for (const det of [1, 1.0034]) {
        const g = ctx.createGain(); g.connect(sfxBus);
        bye(g, t + dur + 0.25);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol * m / 2, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur / (1 + i * 0.5));
        osc('sine', f * r * det, t, t + dur, g);
      }
    });
  }
  const RC_PENTA = [1, 1.125, 1.25, 1.5, 1.667];
  /** Respiração do jogador no frio: sopro curto e macio. */
  function regiceBreath() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.9, 0.018, 'bandpass', 1900, 850, 0, 0.7);
    hiss(0.6, 0.008, 'highpass', 4600, 3000, 0.06, 0.8);
  }
  /** Um cristal baixo acende: pingo de vidro (i = posição no anel). */
  function regiceCrystal(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 1568 * RC_PENTA[(i | 0) % 5] * ((i | 0) >= 5 ? 1.5 : 1) / 1.5;
    glass(f, 1.1, 0.026);
    hiss(0.1, 0.01, 'highpass', 6000, 4000, 0, 1);
  }
  /** Gelo que racha devagar: estalos finos e um ranger longo (dur s, k 0..1). */
  function regiceCrack(dur, k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.3, k == null ? 1 : k)), d = Math.max(0.5, dur || 2);
    hiss(d, 0.012 * v, 'bandpass', 900, 2400, 0, 1.4);
    hiss(d, 0.006 * v, 'highpass', 5200, 7600, 0.1, 0.7);
    const n = Math.floor(d * 6.5);
    for (let i = 0; i < n; i++) {
      const at = (i / n) * d + (((i * 53) % 9) - 4) * 0.018;
      const f = 2600 + ((i * 487) % 2400);
      tone('triangle', f, f * 0.42, 0.03, 0.02 * v, Math.max(0, at));
      hiss(0.04, 0.024 * v, 'bandpass', 4800 + ((i * 331) % 2000), 2200, Math.max(0, at), 1.6);
      if (i % 5 === 2) glass(1320 + ((i * 211) % 900), 0.5, 0.008 * v, Math.max(0, at) + 0.01);
    }
    tone('sine', 64, 52, d, 0.02 * v);
  }
  /** A luz azul percorre as rachaduras: varredura de vidro que sobe e um acorde ao chegar. */
  function regicePulse(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.4, Math.min(1.4, k == null ? 1 : k));
    tone('sine', 330, 1500, 1.5, 0.03 * v);
    tone('triangle', 660, 2200, 1.3, 0.012 * v, 0.1);
    hiss(1.4, 0.03 * v, 'bandpass', 1400, 6400, 0, 0.9);
    hiss(1.2, 0.014 * v, 'highpass', 5000, 9000, 0.2, 0.7);
    [1046, 1568, 2093].forEach((f, i) => glass(f, 1.6, 0.02 * v, 0.9 + i * 0.07));
    tone('sine', 82, 64, 1.4, 0.05 * v, 0.1);
  }
  /** Fragmento do muro: kind 0 sobe flutuando (brilho suave), 1 cai e se parte (tilintar). */
  function regiceShard(kind, n) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 1760 + ((n | 0) * 233) % 900;
    if (!kind) {
      tone('sine', f * 0.7, f, 0.9, 0.012);
      glass(f, 0.9, 0.01, 0.05);
      hiss(0.3, 0.006, 'highpass', 6000, 4000, 0, 1);
    } else {
      tone('triangle', f * 1.4, f * 0.6, 0.06, 0.03);
      hiss(0.1, 0.04, 'bandpass', 5200, 2800, 0, 1.4);
      for (let i = 0; i < 4; i++) glass(f * (1 + i * 0.19), 0.5, 0.014, 0.02 + i * 0.05);
      tone('sine', 150, 70, 0.14, 0.04, 0.01);
    }
  }
  /** O piso vibra uma vez: estrondo grave contido, gelo que estala e a neve que cai das paredes. */
  function regiceQuake() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 62, 28, 1.8, 0.22);
    tone('sine', 120, 52, 0.9, 0.07, 0.03);
    INST.kick(ctx.currentTime, 0.7, sfxBus);
    hiss(1.6, 0.12, 'lowpass', 700, 70, 0, 1.0);
    hiss(0.6, 0.06, 'highpass', 3400, 1600, 0.02, 0.8);
    for (let i = 0; i < 12; i++) glass(1500 + ((i * 317) % 1800), 0.5, 0.012, 0.15 + i * 0.1 + (i % 3) * 0.04);
    hiss(2.4, 0.02, 'highpass', 4600, 2600, 0.3, 0.7);
  }
  /** A neve escorre pelos blocos: chiado macio e grãos. */
  function regiceSlide(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(0.5, dur || 2);
    hiss(d, 0.04, 'bandpass', 2400, 1000, 0, 0.8);
    hiss(d, 0.012, 'highpass', 4800, 3200, 0.1, 0.7);
    for (let i = 0; i < Math.floor(d * 9); i++) tone('triangle', 3000 + ((i * 421) % 1800), 1800, 0.02, 0.008, i * (d / (d * 9)) + (i % 3) * 0.02);
  }
  /** O centro clareia por baixo do gelo: zumbido frio que cresce. */
  function regiceGlow() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    [[196, 'sine', 0.03], [293.7, 'sine', 0.018], [587.3, 'triangle', 0.008], [1175, 'sine', 0.005]].forEach(([f, type, vol], i) => {
      const dur = 3.4, g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t0 + dur + 0.4);
      g.gain.setValueAtTime(0.0001, t0 + i * 0.2);
      g.gain.linearRampToValueAtTime(vol, t0 + 1.8);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      const o = osc(type, f, t0 + i * 0.2, t0 + dur, g);
      o.frequency.exponentialRampToValueAtTime(f * 1.06, t0 + dur);
    });
    hiss(3, 0.012, 'bandpass', 800, 2200, 0, 1.2);
  }
  /** O brilho desce pela silhueta: varredura brilhante e curta. */
  function regiceSheen() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.3, 0.03, 'bandpass', 2000, 7000, 0, 1.0);
    tone('sine', 1180, 2600, 1.3, 0.02);
    tone('sine', 1780, 3400, 1.1, 0.01, 0.1);
    glass(2093, 1.4, 0.012, 1.1);
  }
  /** As cunhas deslizam: gelo raspando em gelo, rangidos agudos e um baque macio ao parar. */
  function regicePlates(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(0.8, dur || 2.2), t0 = ctx.currentTime;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.07, t0 + 0.4);
    g.gain.setValueAtTime(0.07, t0 + Math.max(0.1, d - 0.7)); g.gain.exponentialRampToValueAtTime(0.0005, t0 + d);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(700, t0); bp.frequency.exponentialRampToValueAtTime(1500, t0 + d);
    const am = ctx.createGain(); am.gain.value = 0.55;
    const lf = ctx.createOscillator(); lf.type = 'square'; lf.frequency.value = 11;
    const lg = ctx.createGain(); lg.gain.value = 0.4; lf.connect(lg); lg.connect(am.gain); lf.start(t0); lf.stop(t0 + d + 0.1);
    noise(t0, d, bp); bp.connect(am); am.connect(g); g.connect(sfxBus);
    [lf, lg, am, bp, g].forEach(n => bye(n, t0 + d + 0.4));
    tone('sine', 52, 36, d, 0.07);
    for (let i = 0; i < 7; i++) tone('sawtooth', 1700 + i * 140, 1100, 0.18, 0.006, 0.1 + i * (d / 8.5));
    for (let i = 0; i < 7; i++) tone('sine', 120 - i * 4, 60, 0.12, 0.06, 0.2 + i * 0.22);
    tone('sine', 68, 30, 0.7, 0.18, d - 0.2);
    hiss(0.5, 0.08, 'lowpass', 1400, 140, d - 0.2, 0.9);
  }
  /** O corpo sobe do poço: pressão fria que cresce, estalos e ar escapando. */
  function regiceRise(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(2, dur || 6);
    tone('sine', 74, 128, d, 0.07);
    tone('triangle', 196, 294, d * 0.85, 0.012, 0.3);
    hiss(d, 0.028, 'bandpass', 600, 1500, 0, 0.9);
    hiss(d * 0.8, 0.012, 'highpass', 4200, 2400, 0.4, 0.7);
  }
  /** Um ponto do rosto acende: sino de vidro (i = 0..6, escala pentatônica). */
  function regiceDot(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const k = Math.max(0, Math.min(6, i | 0));
    const f = 523.25 * [1, 1.125, 1.25, 1.5, 1.667, 1.875, 2][k];
    glass(f, 2.2, 0.045);
    tone('sine', f / 2, f / 2, 0.8, 0.012);
    hiss(0.06, 0.012, 'highpass', 6000, 4000, 0, 1);
  }
  /** Lasca de gelo que escorre e se desfaz no chão: tilintar curto. */
  function regiceTinkle(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.3, Math.min(1.2, k == null ? 1 : k));
    const f = 2200 + ((v * 1237) % 1400);
    glass(f, 0.45, 0.012 * v);
    hiss(0.12, 0.012 * v, 'highpass', 6400, 3800, 0.02, 1);
  }
  /** Os pontos piscam juntos: acorde suave de vidro e um pulso grave. */
  function regiceBlink() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [523, 784, 1046, 1568].forEach((f, i) => glass(f, 2.2, 0.03 / (1 + i * 0.2), i * 0.02));
    tone('sine', 98, 82, 1.3, 0.1);
    INST.kick(ctx.currentTime, 0.4, sfxBus);
    hiss(1.0, 0.012, 'highpass', 5000, 2800, 0, 0.8);
  }
  /** Os cristais da câmara respondem ao pulso: cluster de pingos e um acorde que dura. */
  function regiceCrystals() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 16; i++) glass(1046 * RC_PENTA[i % 5] * (i > 9 ? 2 : 1), 1.6, 0.016, i * 0.065);
    [1046, 1318, 1568, 2093].forEach((f, i) => glass(f, 3.4, 0.022, 0.1 + i * 0.05));
    hiss(1.4, 0.024, 'bandpass', 2400, 7200, 0, 0.9);
    tone('sine', 130, 98, 1.6, 0.07);
  }
  /** A geada cobre as bordas: estalos finos em crescendo. */
  function regiceFrost(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(1, dur || 2.5);
    hiss(d, 0.014, 'highpass', 4000, 7600, 0, 0.7);
    const n = Math.floor(d * 12);
    for (let i = 0; i < n; i++) {
      const at = Math.pow(i / n, 0.8) * d, f = 3200 + ((i * 397) % 2800);
      tone('triangle', f, f * 0.5, 0.02, 0.006 + 0.012 * (i / n), at);
    }
  }
  /** Os cristais soam como taças: harmônica de vidro com vibrato lento (~5 s). */
  function regiceChime() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    [784, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
      for (const det of [1, 1.0052]) {
        const dur = 5.4, g = ctx.createGain(); g.connect(sfxBus);
        bye(g, t0 + dur + 0.4);
        g.gain.setValueAtTime(0.0001, t0 + i * 0.12);
        g.gain.linearRampToValueAtTime(0.017 / (1 + i * 0.28), t0 + 1.6 + i * 0.12);
        g.gain.setValueAtTime(0.017 / (1 + i * 0.28), t0 + 3.2);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
        const o = osc('sine', f * det, t0 + i * 0.12, t0 + dur, g);
        const vib = ctx.createOscillator(); vib.frequency.value = 5 + i * 0.4;
        const vg = ctx.createGain(); vg.gain.value = f * 0.002; vib.connect(vg); vg.connect(o.frequency); vib.start(t0); vib.stop(t0 + dur + 0.1);
        bye(vib, t0 + dur + 0.4); bye(vg, t0 + dur + 0.4);
      }
    });
    tone('sine', 196, 196, 5, 0.03, 0.2);
    hiss(4.5, 0.01, 'highpass', 5200, 8000, 0.4, 0.7);
  }
  /** Baixa os braços: o tom desce e o ar se acalma. */
  function regiceLower() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 880, 440, 2.2, 0.018);
    tone('triangle', 440, 220, 2.2, 0.01, 0.1);
    hiss(2.2, 0.02, 'lowpass', 3000, 300, 0, 0.8);
    for (let i = 0; i < 6; i++) glass(1760 - i * 120, 0.6, 0.008, 0.4 + i * 0.22);
  }
  /** A luta começa: notas espaçadas de vidro com eco e o vento da caverna. */
  function regiceStart() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [[1046.5, 0], [784, 1.3], [1174.7, 2.5], [880, 3.9]].forEach(([f, at]) => { glass(f, 3.0, 0.03, at); glass(f * 2, 1.8, 0.01, at + 0.23); });
    hiss(4.5, 0.014, 'bandpass', 420, 720, 0, 1.2);
    tone('sine', 55, 55, 4.5, 0.04);
  }
  /** O impulso final: baque seco de gelo e um tilintar. */
  function regiceStep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 90, 36, 0.9, 0.18);
    INST.kick(ctx.currentTime, 0.7, sfxBus);
    hiss(0.7, 0.09, 'lowpass', 2200, 120, 0, 0.8);
    glass(1568, 1.0, 0.018, 0.04);
    glass(2349, 0.7, 0.01, 0.08);
  }

  /* ============ Registeel — "O Despertar da Tumba" ============
   * Cama de som: vibração grave sob o chão, ressonância metálica (parciais inarmônicos com tremolo lento)
   * e poeira fina. Os marcos são one-shots: marcas que acendem como placas de bronze, o selo que afunda,
   * estalos secos, a linha de luz, a íris que range e se abre, o tremor, a subida, o pouso controlado,
   * as brasas do rosto, o pulso pela câmara, o gongo nas placas do muro e o punho que fecha. */
  let rsAirNodes = null;
  function registeelAirStop() {
    if (!rsAirNodes || !ctx) { rsAirNodes = null; return; }
    const n = rsAirNodes;
    rsAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.ug.gain.setTargetAtTime(0.0001, t, 0.25);
      n.mg.gain.setTargetAtTime(0.0001, t, 0.25);
      n.dg.gain.setTargetAtTime(0.0001, t, 0.25);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s2.stop(); n.o1.stop(); n.o2.stop(); n.m1.stop(); n.m2.stop(); n.m3.stop(); n.l1.stop(); n.l2.stop(); } catch (e2) { /* já parado */ }
      try { [n.ug, n.ub, n.og, n.mg, n.mm, n.dg, n.db, n.lg, n.l2g].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 900);
  }
  /** rumble/metal/dust: ganhos; pulse 0..1: quanto o ronco respira. Qualquer < 0 corta. */
  function registeelAir(rumble, metal, dust, pulse) {
    if (!ctx) return;
    if (rumble < 0 || metal < 0 || dust < 0) { registeelAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { registeelAirStop(); return; }
    if (!rsAirNodes) {
      if (rumble <= 0.0004 && metal <= 0.0004 && dust <= 0.0004) return;
      const mkSrc = rate => {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.start();
        return s;
      };
      const ug = ctx.createGain(); ug.gain.value = 0.0001; ug.connect(sfxBus);
      const ub = ctx.createBiquadFilter(); ub.type = 'lowpass'; ub.frequency.value = 110; ub.Q.value = 1.4; ub.connect(ug);
      const s1 = mkSrc(0.35); s1.connect(ub);
      const og = ctx.createGain(); og.gain.value = 0.6; og.connect(ug);
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 34; o1.connect(og); o1.start();
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 51.2; o2.connect(og); o2.start();
      // ressonância de metal: três parciais inarmônicos com tremolo lento
      const mg = ctx.createGain(); mg.gain.value = 0.0001; mg.connect(sfxBus);
      const mm = ctx.createGain(); mm.gain.value = 0.7; mm.connect(mg);
      const mkM = f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(mm); o.start(); return o; };
      const m1 = mkM(146.8), m2 = mkM(404.6), m3 = mkM(781.3);
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.21;
      const l2g = ctx.createGain(); l2g.gain.value = 0.4; l2.connect(l2g); l2g.connect(mm.gain); l2.start();
      // poeira fina
      const dg = ctx.createGain(); dg.gain.value = 0.0001; dg.connect(sfxBus);
      const db = ctx.createBiquadFilter(); db.type = 'highpass'; db.frequency.value = 3800; db.Q.value = 0.6; db.connect(dg);
      const s2 = mkSrc(1.1); s2.connect(db);
      const l1 = ctx.createOscillator(); l1.frequency.value = 0.3;
      const lg = ctx.createGain(); lg.gain.value = 0; l1.connect(lg); lg.connect(ug.gain); l1.start();
      rsAirNodes = { ug, ub, og, o1, o2, s1, s2, mg, mm, m1, m2, m3, l1, l2, lg, l2g, dg, db };
    }
    const t = ctx.currentTime, n = rsAirNodes;
    const p = Math.max(0, Math.min(1, pulse || 0));
    n.ug.gain.setTargetAtTime(Math.max(0.0001, rumble), t, 0.5);
    n.mg.gain.setTargetAtTime(Math.max(0.0001, metal), t, 0.7);
    n.dg.gain.setTargetAtTime(Math.max(0.0001, dust), t, 0.3);
    n.lg.gain.setTargetAtTime(rumble * 0.45 * p, t, 0.5);
  }
  /** Marca de piso que acende: toque de bronze seco e um brilho elétrico fino (i = ordem, escala pentatônica). */
  function registeelMark(i, at = 0) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const sc = [1, 1.125, 1.333, 1.5, 1.778][((i | 0) % 5 + 5) % 5] * ((i | 0) >= 5 && (i | 0) % 10 >= 5 ? 2 : 1);
    const f = 196 * sc;
    clank(f, 1.2, 0.034, at);
    tone('sine', f * 2, f * 2, 0.5, 0.012, at + 0.005);
    tone('triangle', 2200 + (i % 4) * 140, 1500, 0.05, 0.012, at + 0.012);
    hiss(0.08, 0.025, 'bandpass', 4200, 2400, at, 2);
    tone('sine', 46, 38, 0.3, 0.05, at);
  }
  /** Sulcos acendendo: um fio de luz que escorre pelo chão. */
  function registeelFlow(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(0.5, dur || 1.2);
    hiss(d, 0.03, 'bandpass', 700, 2600, 0, 1.6);
    tone('sine', 520, 1180, d, 0.014);
    tone('triangle', 780, 1760, d * 0.9, 0.006, 0.05);
  }
  /** A plataforma afunda: baque surdo, aço assentando e poeira. */
  function registeelSink() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 62, 24, 1.4, 0.22);
    INST.kick(ctx.currentTime, 0.8, sfxBus);
    hiss(1.2, 0.1, 'lowpass', 900, 90, 0, 0.9);
    clank(118, 1.6, 0.04, 0.03);
    clank(236, 1.0, 0.016, 0.06);
    hiss(1.6, 0.03, 'highpass', 3200, 1500, 0.1, 0.8);
  }
  /** Estalos secos de pedra e metal que se ajustam. */
  function registeelCrack() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [0, 0.17, 0.31, 0.62, 0.74, 1.05, 1.3].forEach((d, i) => {
      hiss(0.04, 0.06 + (i % 3) * 0.015, 'bandpass', 2400 + (i * 613) % 1800, 900, d, 1.6);
      tone('triangle', 900 + (i * 337) % 700, 260, 0.05, 0.03, d);
      if (i % 2 === 0) tone('sine', 150 - i * 8, 70, 0.16, 0.05, d);
    });
    hiss(1.5, 0.025, 'lowpass', 600, 120, 0, 0.9);
  }
  /** A linha de luz racha o selo: estalo elétrico fino que se ramifica. */
  function registeelSeam() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 880, 1760, 1.3, 0.02);
    tone('triangle', 1320, 2640, 1.0, 0.008, 0.1);
    hiss(1.4, 0.03, 'highpass', 4200, 8000, 0, 0.7);
    for (let i = 0; i < 6; i++) tone('square', 2400 + i * 260, 1200, 0.014, 0.008, 0.1 + i * 0.2);
    tone('sine', 55, 48, 1.4, 0.05);
  }
  /** A íris se abre: aço raspando em aço, catracas e o ar sendo puxado para dentro. */
  function registeelOpen(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(1.5, dur || 3.0), t0 = ctx.currentTime;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.09, t0 + 0.5);
    g.gain.setValueAtTime(0.09, t0 + d - 0.6); g.gain.exponentialRampToValueAtTime(0.0005, t0 + d);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(260, t0); bp.frequency.exponentialRampToValueAtTime(520, t0 + d);
    const am = ctx.createGain(); am.gain.value = 0.55;
    const lf = ctx.createOscillator(); lf.type = 'square'; lf.frequency.value = 14;
    const lg = ctx.createGain(); lg.gain.value = 0.4; lf.connect(lg); lg.connect(am.gain); lf.start(t0); lf.stop(t0 + d + 0.1);
    noise(t0, d, bp); bp.connect(am); am.connect(g); g.connect(sfxBus);
    [lf, lg, am, bp, g].forEach(n => bye(n, t0 + d + 0.4));
    tone('sawtooth', 70, 54, d, 0.024);
    tone('sine', 42, 28, d, 0.09);
    hiss(d, 0.05, 'lowpass', 260, 1600, 0.1, 0.8);
    for (let i = 0; i < Math.floor(d * 3.5); i++) {
      tone('triangle', 620 + (i * 211) % 400, 300, 0.03, 0.018, 0.1 + i * (d / (d * 3.5)));
      if (i % 2 === 0) clank(310 + (i * 53) % 90, 0.35, 0.012, 0.1 + i * (d / (d * 3.5)));
    }
    hiss(d - 0.4, 0.03, 'highpass', 3000, 1600, 0.3, 0.8);
  }
  /** O chão treme uma vez: estrondo grave, vibração de peças e o eco nas paredes. */
  function registeelQuake() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 52, 22, 2.2, 0.28);
    tone('sine', 104, 40, 1.1, 0.08);
    INST.kick(ctx.currentTime, 1.0, sfxBus);
    hiss(2.2, 0.16, 'lowpass', 1800, 70, 0, 0.8);
    for (let i = 0; i < 14; i++) tone('triangle', 520 + (i * 173) % 700, 240, 0.05, 0.016, 0.1 + i * 0.07 + (i % 2) * 0.03);
    clank(150, 2.0, 0.03, 0.2);
    hiss(2.0, 0.04, 'highpass', 3000, 1500, 0.3, 0.8);
  }
  /** O corpo sobe da cavidade: pressão que cresce, aço rangendo, brilho metálico. */
  function registeelRise(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(2, dur || 4.4);
    hiss(d + 0.4, 0.06, 'bandpass', 120, 300, 0, 0.9);
    tone('sine', 38, 66, d, 0.1);
    tone('sawtooth', 55, 82, d, 0.016, 0.2);
    tone('triangle', 147, 220, d * 0.9, 0.01, 0.5);
    for (let i = 0; i < 6; i++) hiss(0.5, 0.02, 'bandpass', 900 + i * 110, 380, 0.6 + i * (d / 7), 4);
  }
  /** Reflexo de luz deslizando sobre o metal: sino agudo e fino. */
  function registeelGlint() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    clank(1180, 1.4, 0.014);
    tone('sine', 2400, 3100, 0.9, 0.01, 0.05);
    hiss(1.2, 0.012, 'highpass', 6000, 9000, 0, 0.7);
  }
  /** A íris se fecha sob o corpo: batidas pesadas de aço, uma após a outra. */
  function registeelClack() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < NSEAM_AUDIO; i++) {
      const d = i * 0.045 + (i % 2) * 0.02;
      tone('sine', 170 - i * 6, 70, 0.14, 0.09, d);
      hiss(0.05, 0.07, 'bandpass', 2800 + (i * 311) % 1200, 1400, d, 2);
      clank(340 + i * 22, 0.4, 0.012, d);
    }
    tone('sine', 55, 30, 0.7, 0.12, 0.3);
    INST.kick(ctx.currentTime + 0.3, 0.6, sfxBus);
  }
  const NSEAM_AUDIO = 8;
  /** O pouso: pesado e controlado; o pulso corre pelos anéis e a poeira se afasta. */
  function registeelLand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 78, 24, 2.2, 0.3);
    tone('sine', 150, 48, 0.9, 0.1);
    INST.kick(ctx.currentTime, 1.0, sfxBus);
    INST.kick(ctx.currentTime + 0.09, 0.6, sfxBus);
    hiss(2.0, 0.17, 'lowpass', 2200, 80, 0, 0.8);
    clank(220, 2.4, 0.05, 0.02);
    clank(330, 1.6, 0.025, 0.04);
    hiss(2.4, 0.05, 'highpass', 3000, 1300, 0.2, 0.7);
    [262, 330, 392, 523].forEach((f, i) => { tone('sine', f, f * 0.995, 1.0, 0.022, 0.2 + i * 0.22); tone('triangle', f * 2, f * 2, 0.4, 0.008, 0.21 + i * 0.22); });
  }
  /** Um ponto do rosto se acende (i = 0..6): brasa com um sino de bronze. */
  function registeelDot(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 262 * [1, 1.125, 1.25, 1.5, 1.667, 1.875, 2][Math.max(0, Math.min(6, i | 0))];
    tone('sine', f, f * 0.99, 0.5, 0.036);
    tone('triangle', f * 2, f * 2, 0.2, 0.01, 0.01);
    clank(f * 1.5, 0.5, 0.01);
    hiss(0.09, 0.02, 'bandpass', 1800, 900, 0, 2);
    tone('sine', 92, 70, 0.18, 0.03);
  }
  /** Pulso que atravessa as marcas e se apaga nas paredes (k 0.6–1.4). */
  function registeelPulse(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.5, Math.min(1.5, k == null ? 1 : k));
    tone('sine', 180, 920, 1.5, 0.03 * v);
    tone('triangle', 360, 1840, 1.2, 0.01 * v, 0.1);
    hiss(1.5, 0.03 * v, 'bandpass', 500, 4200, 0, 1.4);
    tone('sine', 62, 46, 1.2, 0.07 * v);
  }
  /** Articulação lenta: servo suave e aço que se ajusta. */
  function registeelFlex() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.9, 0.04, 'bandpass', 420, 900, 0, 3);
    tone('sawtooth', 120, 168, 0.8, 0.014);
    tone('triangle', 840, 520, 0.4, 0.01, 0.5);
    clank(540, 0.5, 0.008, 0.85);
  }
  /** O gongo: placas do muro vibrando num eco grave. */
  function registeelGong() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [[110, 4.0, 0.06], [165.5, 3.2, 0.035], [247, 2.4, 0.02], [331, 1.8, 0.012]].forEach(([f, d, v], i) => {
      clank(f, d, v, i * 0.04);
      tone('sine', f * 0.5, f * 0.5, d, v * 0.5, i * 0.04);
    });
    hiss(3.5, 0.03, 'bandpass', 380, 200, 0, 2);
    for (let i = 0; i < 12; i++) tone('triangle', 700 + (i * 197) % 600, 300, 0.04, 0.01, 0.3 + i * 0.2 + (i % 2) * 0.05);
  }
  /** Peças de metal que pulam e caem: tinidos secos espaçados. */
  function registeelRattle(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.4, Math.min(1.3, k == null ? 1 : k));
    for (let i = 0; i < 11; i++) {
      const d = 0.05 + i * 0.075 + ((i * 53) % 7) * 0.012, f = 1100 + (i * 487) % 1500;
      tone('triangle', f, f * 0.5, 0.04, 0.03 * v, d);
      hiss(0.04, 0.03 * v, 'bandpass', 3200 + (i * 331) % 1400, 1400, d, 2);
      if (i % 3 === 0) clank(f * 0.4, 0.3, 0.008 * v, d);
    }
  }
  /** Peças de sucata deslizando devagar pelo piso. */
  function registeelSlide(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(1, dur || 4);
    hiss(d, 0.014, 'bandpass', 2600, 1700, 0, 3);
    hiss(d, 0.02, 'bandpass', 800, 520, 0.2, 2.4);
    for (let i = 0; i < Math.floor(d * 1.6); i++) tone('triangle', 1400 + (i * 331) % 900, 700, 0.025, 0.01, 0.3 + i * 0.6 + (i % 2) * 0.1);
  }
  /** O punho fecha e bate: clangor grave, tremor curto e peças que saltam. */
  function registeelSlam() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    clank(196, 1.8, 0.06);
    clank(294, 1.2, 0.03, 0.01);
    tone('sine', 66, 26, 1.4, 0.24);
    INST.kick(ctx.currentTime, 1.0, sfxBus);
    hiss(1.4, 0.14, 'lowpass', 1800, 80, 0, 0.8);
    hiss(0.5, 0.05, 'bandpass', 2600, 900, 0.02, 1.4);
    registeelRattle(0.9);
  }
  /** Todos os pontos acendem juntos: acorde quente de bronze e um pulso grave. */
  function registeelEyes() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [196, 294, 392, 494].forEach((f, i) => { tone(i % 2 ? 'triangle' : 'sine', f, f, 2.2, 0.03 / (1 + i * 0.25), i * 0.03); clank(f * 1.5, 1.6, 0.008, i * 0.03); });
    tone('sine', 55, 48, 1.8, 0.12);
    INST.kick(ctx.currentTime, 0.5, sfxBus);
    hiss(1.4, 0.02, 'highpass', 4200, 2200, 0, 0.8);
  }
  /** As marcas se apagam: tom que desce e o ar que esvazia. */
  function registeelOut() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 880, 196, 2.6, 0.022);
    tone('triangle', 440, 98, 2.6, 0.012, 0.1);
    hiss(2.6, 0.03, 'lowpass', 3000, 200, 0, 0.8);
    for (let i = 0; i < 6; i++) tone('sine', 1320 - i * 140, 660 - i * 70, 0.3, 0.006, 0.2 + i * 0.3);
  }
  /** A luta começa: batidas graves espaçadas, metal e o eco da tumba. */
  function registeelStart() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [0, 0.8, 1.6, 2.8].forEach((d, i) => {
      INST.kick(ctx.currentTime + d, 1.2 - i * 0.1, sfxBus);
      tone('sine', 88 - i * 6, 36, 0.6, 0.12, d);
      clank(220 - i * 12, 1.4, 0.018, d + 0.02);
      hiss(0.3, 0.05, 'lowpass', 1300, 180, d, 0.9);
    });
    hiss(3.6, 0.025, 'bandpass', 260, 160, 0.2, 2);
  }
  /** O passo pesado final. */
  function registeelStep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 84, 28, 0.9, 0.22);
    INST.kick(ctx.currentTime, 0.9, sfxBus);
    hiss(0.9, 0.12, 'lowpass', 1800, 90, 0, 0.8);
    clank(230, 1.2, 0.03, 0.03);
  }

  /* ====================== LATIOS E LATIAS ======================
   * Camada procedural da entrada "Os Guardiões de Altomare": a cidade (água e murmúrio que somem quando
   * ela para), sinos distantes, gôndola, esfera da fonte, água que inverte a corrente, a sombra sem dono,
   * Latias como reflexo (vidro rosado), Latios cortando o céu (vento com Doppler), o toque das duas luzes,
   * a órbita, a correnteza nos sulcos, o último pulso e a abertura da música. */
  let ltAirNodes = null;
  function latiAirStop() {
    if (!ltAirNodes || !ctx) { ltAirNodes = null; return; }
    const n = ltAirNodes;
    ltAirNodes = null;
    const t = ctx.currentTime;
    try {
      n.wg.gain.setTargetAtTime(0.0001, t, 0.25);
      n.ng.gain.setTargetAtTime(0.0001, t, 0.25);
      n.sg.gain.setTargetAtTime(0.0001, t, 0.25);
    } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s2.stop(); n.s3.stop(); n.l1.stop(); n.l2.stop(); n.h1.stop(); n.h2.stop(); } catch (e2) { /* já parado */ }
      try { [n.wg, n.ng, n.sg, n.wb, n.nb, n.sm, n.lg, n.l2g, n.mg].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 900);
  }
  /** water: ondas e murmúrio · wind: vento · shim: brilho de vidro. Qualquer < 0 corta. */
  function latiAir(water, wind, shim) {
    if (!ctx) return;
    if (water < 0 || wind < 0 || shim < 0) { latiAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { latiAirStop(); return; }
    if (!ltAirNodes) {
      if (water <= 0.0004 && wind <= 0.0004 && shim <= 0.0004) return;
      const mkSrc = rate => {
        const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true; s2.playbackRate.value = rate; s2.start();
        return s2;
      };
      // água de canal: marulho em banda média cujo ganho ondula devagar, e um murmúrio grave de cidade
      const wg = ctx.createGain(); wg.gain.value = 0.0001; wg.connect(sfxBus);
      const wb = ctx.createBiquadFilter(); wb.type = 'bandpass'; wb.frequency.value = 1500; wb.Q.value = 1.1; wb.connect(wg);
      const s1 = mkSrc(0.7); s1.connect(wb);
      const mg = ctx.createGain(); mg.gain.value = 0.9; mg.connect(wg);
      const mb = ctx.createBiquadFilter(); mb.type = 'lowpass'; mb.frequency.value = 380; mb.Q.value = 0.6; mb.connect(mg);
      const s3 = mkSrc(0.45); s3.connect(mb);
      const l1 = ctx.createOscillator(); l1.frequency.value = 0.31;
      const lg = ctx.createGain(); lg.gain.value = 0.3; l1.connect(lg); lg.connect(wg.gain); l1.start();
      // vento
      const ng = ctx.createGain(); ng.gain.value = 0.0001; ng.connect(sfxBus);
      const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 640; nb.Q.value = 0.9; nb.connect(ng);
      const s2 = mkSrc(0.9); s2.connect(nb);
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.17;
      const l2g = ctx.createGain(); l2g.gain.value = 260; l2.connect(l2g); l2g.connect(nb.frequency); l2.start();
      // brilho de vidro
      const sg = ctx.createGain(); sg.gain.value = 0.0001; sg.connect(sfxBus);
      const sm = ctx.createGain(); sm.gain.value = 0.7; sm.connect(sg);
      const mkH = f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(sm); o.start(); return o; };
      const h1 = mkH(1319), h2 = mkH(1976);
      ltAirNodes = { wg, wb, ng, nb, sg, sm, s1, s2, s3, l1, l2, lg, l2g, mg, h1, h2 };
    }
    const t = ctx.currentTime, n = ltAirNodes;
    n.wg.gain.setTargetAtTime(Math.max(0.0001, water), t, 0.6);
    n.ng.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.45);
    n.sg.gain.setTargetAtTime(Math.max(0.0001, shim), t, 0.5);
    n.nb.frequency.setTargetAtTime(520 + Math.min(1, wind * 20) * 900, t, 0.5);
  }
  /** Sino distante: parciais inarmônicos com decaimento longo. */
  function latiBell(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = [196, 220, 174.6][(i | 0) % 3];
    const t = ctx.currentTime;
    [[1, 1], [2.0, 0.55], [2.76, 0.4], [5.4, 0.14]].forEach(([r, m], k) => {
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t + 4);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.026 * m, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 3.2 / (1 + k * 0.5));
      osc('sine', f * r, t, t + 3.4, g);
    });
  }
  /** Remo na água. */
  function latiGondola() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 190, 120, 0.16, 0.022);
    hiss(0.4, 0.014, 'bandpass', 1100, 420, 0.02, 0.9);
    hiss(0.25, 0.008, 'highpass', 3800, 2400, 0.12, 0.8);
  }
  /** A esfera da fonte pulsa. */
  function latiOrb(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.4, Math.min(1.5, k == null ? 1 : k));
    tone('sine', 262, 262, 2.0, 0.03 * v);
    tone('sine', 392, 392, 1.8, 0.02 * v, 0.04);
    glass(1568, 1.9, 0.022 * v);
    glass(2093, 1.6, 0.012 * v, 0.14);
    hiss(0.7, 0.008 * v, 'highpass', 5200, 3400, 0.02, 0.7);
  }
  /** A água do canal passa a correr contra a corrente. */
  function latiReverse(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(1, dur || 3);
    hiss(d, 0.02, 'bandpass', 480, 1900, 0, 2.2);
    hiss(d, 0.01, 'bandpass', 2600, 900, 0.2, 1.6);
    tone('sine', 190, 82, d, 0.028);
    for (let i = 0; i < 6; i++) glass(1100 + ((i * 197) % 700), 0.5, 0.009, 0.3 + i * (d / 7));
  }
  /** Passa uma sombra sem dono. */
  function latiShadow() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.7, 0.034, 'lowpass', 1100, 180, 0, 0.8);
    hiss(1.3, 0.012, 'highpass', 2200, 5200, 0.3, 0.7);
    tone('sine', 74, 48, 1.7, 0.034);
  }
  /** Latias surge como reflexo na água da fonte. */
  function latiReflect() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1319, 1.9, 0.02);
    glass(1760, 2.0, 0.014, 0.22);
    hiss(1.0, 0.008, 'highpass', 5600, 3600, 0.1, 0.7);
    tone('sine', 220, 262, 1.6, 0.018);
  }
  function latiTilt() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1976, 0.9, 0.01);
    tone('sine', 1245, 1480, 0.3, 0.012, 0.03);
  }
  /** Atravessa a superfície: o corpo de verdade aparece no ar. */
  function latiEmerge() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [880, 1109, 1319, 1760, 2217, 2637].forEach((f, i) => {
      tone('triangle', f, f, 0.5, 0.012, i * 0.075);
      glass(f, 0.9, 0.008, i * 0.075 + 0.02);
    });
    hiss(0.8, 0.03, 'bandpass', 2400, 800, 0, 1.2);
    tone('sine', 300, 960, 0.8, 0.022);
    tone('sine', 120, 70, 0.9, 0.04, 0.05);
  }
  /** Grito curto. who 0 = Latios (mais grave e reto), 1 = Latias (mais doce, com vibrato). */
  function latiCry(who, k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.4, Math.min(1.3, k == null ? 1 : k));
    const t = ctx.currentTime;
    const lat = who === 1;
    const f0 = lat ? 880 : 640, f1 = lat ? 1480 : 1060, f2 = lat ? 1180 : 820, dur = lat ? 0.68 : 0.54;
    const g = ctx.createGain(); g.connect(sfxBus);
    bye(g, t + dur + 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05 * v, t + 0.06);
    g.gain.setValueAtTime(0.05 * v, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    const o = osc(lat ? 'sine' : 'triangle', f0, t, t + dur, g);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.4);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = lat ? 7.2 : 5.5;
    const lg = ctx.createGain(); lg.gain.value = lat ? 26 : 12; lfo.connect(lg); lg.connect(o.frequency);
    lfo.start(t); lfo.stop(t + dur + 0.1); bye(lfo, t + dur + 0.2); bye(lg, t + dur + 0.2);
    const h = osc('sine', f1 * 1.5, t, t + dur, (() => { const hg = ctx.createGain(); hg.gain.value = 0.012 * v; hg.connect(g); bye(hg, t + dur + 0.3); return hg; })());
    h.frequency.exponentialRampToValueAtTime(f2 * 1.5, t + dur);
    glass(lat ? 1976 : 1568, 0.9, 0.008 * v, 0.1);
  }
  function latiLook() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 1320, 1480, 0.18, 0.016);
    tone('sine', 1568, 1760, 0.2, 0.012, 0.14);
  }
  /** Um som de vento atravessa a praça. */
  function latiGust(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(0.8, dur || 1.8);
    hiss(d, 0.05, 'bandpass', 420, 1700, 0, 0.9);
    hiss(d, 0.02, 'highpass', 2800, 6200, 0.1, 0.7);
    tone('sine', 110, 150, d, 0.02);
  }
  /** Faixa azul entre os telhados: varredura aguda que cai (Doppler). */
  function latiStreak() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 3400, 820, 0.8, 0.026);
    hiss(0.8, 0.034, 'bandpass', 4600, 1100, 0, 2);
    hiss(1.0, 0.02, 'highpass', 3000, 1400, 0.05, 0.7);
  }
  /** Latios em alta velocidade: passes de vento que vão perdendo força até frear. */
  function latiFly(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(2, dur || 4);
    [0, 0.14, 0.3, 0.5, 0.72].forEach((u, i) => {
      const k = 1 - i * 0.17;
      hiss(0.55, 0.06 * k, 'bandpass', 3400 - i * 380, 520, u * d, 1.2);
      tone('sine', 320 - i * 30, 90, 0.55, 0.03 * k, u * d);
    });
    hiss(d, 0.022, 'bandpass', 800, 1900, 0, 0.8);
    tone('sine', 150, 88, d, 0.012);
  }
  function latiBrake() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 760, 190, 1.0, 0.026);
    hiss(1.1, 0.05, 'bandpass', 2600, 280, 0, 1.0);
    hiss(0.7, 0.02, 'highpass', 4400, 1600, 0.05, 0.7);
  }
  function latiApproach() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1175, 1.5, 0.014);
    tone('sine', 440, 523, 1.2, 0.016);
    hiss(0.9, 0.006, 'highpass', 5400, 3800, 0.1, 0.7);
  }
  /** Latias toca a asa de Latios: duas notas (azul e rosa) que se encontram em quinta. */
  function latiTouch() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1319, 2.2, 0.032);
    glass(1976, 2.4, 0.03, 0.06);
    glass(2637, 1.8, 0.012, 0.12);
    tone('sine', 220, 330, 1.0, 0.024);
    hiss(1.0, 0.014, 'highpass', 6200, 4200, 0.02, 0.7);
  }
  /** A esfera responde: acorde suave que enche a praça. */
  function latiGlow() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [262, 330, 392, 523].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.12;
      const g = ctx.createGain(); g.connect(sfxBus); bye(g, t + 3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.02, t + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 2.6);
      osc('sine', f, t, t + 2.7, g);
    });
    glass(2093, 1.8, 0.014, 0.4);
    glass(2637, 1.6, 0.01, 0.7);
  }
  /** Órbita em conjunto: arpejos de vidro que sobem e varreduras de ar. */
  function latiOrbit(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(2, dur || 5);
    const N = [1, 1.125, 1.25, 1.5, 1.667];
    for (let i = 0; i < 14; i++) {
      const at = (i / 14) * d * 0.92;
      glass(784 * N[i % 5] * (1 + Math.floor(i / 5)), 0.9, 0.012, at);
    }
    tone('triangle', 330, 660, d, 0.012);
    hiss(d, 0.035, 'bandpass', 700, 2600, 0, 1.0);
    hiss(d * 0.5, 0.03, 'bandpass', 3200, 900, d * 0.5, 1.0);
  }
  function latiSplit() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1568, 1.2, 0.014);
    glass(1319, 1.4, 0.012, 0.12);
    hiss(0.5, 0.006, 'highpass', 5600, 3800, 0, 0.7);
  }
  function latiCross() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.7, 0.065, 'bandpass', 3600, 480, 0, 1.2);
    tone('sine', 520, 170, 0.7, 0.03);
    hiss(0.9, 0.02, 'highpass', 2200, 5600, 0.1, 0.7);
  }
  /** A corrente de vento percorre os sulcos. */
  function latiGrooves(dur) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const d = Math.max(1, dur || 2);
    hiss(d, 0.026, 'bandpass', 1700, 3700, 0, 3);
    hiss(d, 0.012, 'bandpass', 900, 2200, 0.15, 2.4);
    for (let i = 0; i < 5; i++) glass(1760 + i * 220, 0.6, 0.007, i * d / 6);
  }
  /** A água entre eles fica azul e rosa: as duas notas soam juntas. */
  function latiLink() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1319, 2.6, 0.018);
    glass(1568, 2.6, 0.018, 0.1);
    glass(1976, 2.4, 0.012, 0.2);
    tone('sine', 196, 196, 2.2, 0.02);
  }
  function latiLean() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 988, 1109, 0.6, 0.014);
    hiss(0.6, 0.012, 'highpass', 4800, 7000, 0.05, 0.8);
    glass(2349, 0.9, 0.007, 0.2);
  }
  function latiTuck() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.4, 0.04, 'highpass', 2000, 5200, 0, 0.8);
    tone('triangle', 300, 190, 0.35, 0.02);
    tone('sine', 90, 140, 0.9, 0.024);
  }
  /** Último pulso da fonte, com todas as lanternas. */
  function latiPulse(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const v = Math.max(0.4, Math.min(1.5, k == null ? 1 : k));
    tone('sine', 110, 165, 1.8, 0.07 * v);
    tone('sine', 220, 330, 1.4, 0.03 * v);
    glass(1568, 2.0, 0.024 * v);
    glass(2093, 2.0, 0.02 * v, 0.06);
    glass(2637, 1.8, 0.014 * v, 0.12);
    hiss(1.6, 0.028 * v, 'bandpass', 500, 4200, 0, 0.9);
  }
  /** Gotas na água (i = qual). */
  function latiRipple(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 900 + ((i | 0) % 5) * 140;
    tone('sine', f * 1.6, f * 0.55, 0.14, 0.018);
    glass(f * 1.7, 0.5, 0.007, 0.02);
  }
  /** A música entra: notas leves e misteriosas, depois uma batida mais rápida. */
  function latiStart() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [880, 1046.5, 1318.5, 1174.7, 1568].forEach((f, i) => {
      const at = [0, 0.3, 0.6, 0.95, 1.35][i];
      tone('triangle', f, f, 0.7, 0.012, at);
      glass(f, 1.0, 0.01, at + 0.01);
    });
    const t0 = ctx.currentTime;
    [1.7, 2.15, 2.55, 2.9, 3.2, 3.45, 3.67, 3.87].forEach((at, i) => {
      INST.kick(t0 + at, 0.28 + i * 0.05, sfxBus);
      hiss(0.07, 0.012 + i * 0.002, 'highpass', 6500, 5200, at + 0.01, 0.8);
    });
  }


  /* ====================== JIRACHI: O Desejo que Não Dorme ======================
   * Cama: grilos e brisa da noite, vento, brilho do cometa e um acorde grave de defesa. Pontuais: flauta e sinos de
   * festival ao longe (a música para no meio de uma nota), sopros das lanternas, pulso do casulo, pétalas de
   * cristal, lanternas que acendem com estrela, subida, fitas, bocejo, giro, bilhetes soltando, desenhos de luz,
   * olho que abre, passo do jogador, alerta, estrela, defesa, música grave que volta, pontos pelo friso e sino. */
  const JR_PENT = [587.3, 659.3, 740, 880, 987.8, 1174.7];
  let jrAirNodes = null;
  function jirachiAirStop() {
    if (!jrAirNodes || !ctx) { jrAirNodes = null; return; }
    const n = jrAirNodes;
    jrAirNodes = null;
    const t = ctx.currentTime;
    try { [n.cg, n.wg, n.sg, n.pg].forEach(g => g.gain.setTargetAtTime(0.0001, t, 0.3)); } catch (e) { /* já cortado */ }
    setTimeout(() => {
      try { n.s1.stop(); n.s2.stop(); n.l1.stop(); n.l2.stop(); n.l3.stop(); n.h.forEach(o => o.stop()); n.p.forEach(o => o.stop()); } catch (e2) { /* já parado */ }
      try { [n.cg, n.am, n.wg, n.sg, n.pg, n.cb, n.nb, n.lg, n.l2g, n.sm, n.pm].forEach(x => x.disconnect()); } catch (e3) { /* já solto */ }
    }, 1000);
  }
  /** night: grilos · wind: brisa · shim: brilho do cometa · pad: acorde grave. Qualquer < 0 corta. */
  function jirachiAir(night, wind, shim, pad) {
    if (!ctx) return;
    if (night < 0 || wind < 0 || shim < 0 || pad < 0) { jirachiAirStop(); return; }
    if (settings.muted || settings.sfx <= 0) { jirachiAirStop(); return; }
    if (!jrAirNodes) {
      if (night <= 0.0004 && wind <= 0.0004 && shim <= 0.0004 && pad <= 0.0004) return;
      const mkSrc = rate => { const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true; s2.playbackRate.value = rate; s2.start(); return s2; };
      // grilos: ruído estreito em 5 kHz cortado por um pulso rápido
      const cg = ctx.createGain(); cg.gain.value = 0.0001; cg.connect(sfxBus);
      const am = ctx.createGain(); am.gain.value = 0.5; am.connect(cg);
      const cb = ctx.createBiquadFilter(); cb.type = 'bandpass'; cb.frequency.value = 5100; cb.Q.value = 14; cb.connect(am);
      const s1 = mkSrc(1.0); s1.connect(cb);
      const l1 = ctx.createOscillator(); l1.type = 'square'; l1.frequency.value = 13.5;
      const lg = ctx.createGain(); lg.gain.value = 0.5; l1.connect(lg); lg.connect(am.gain); l1.start();
      // brisa
      const wg = ctx.createGain(); wg.gain.value = 0.0001; wg.connect(sfxBus);
      const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 620; nb.Q.value = 0.9; nb.connect(wg);
      const s2 = mkSrc(0.85); s2.connect(nb);
      const l2 = ctx.createOscillator(); l2.frequency.value = 0.19;
      const l2g = ctx.createGain(); l2g.gain.value = 240; l2.connect(l2g); l2g.connect(nb.frequency); l2.start();
      // brilho do cometa
      const sg = ctx.createGain(); sg.gain.value = 0.0001; sg.connect(sfxBus);
      const sm = ctx.createGain(); sm.gain.value = 0.7; sm.connect(sg);
      const l3 = ctx.createOscillator(); l3.frequency.value = 0.27;
      const l3g = ctx.createGain(); l3g.gain.value = 0.25; l3.connect(l3g); l3g.connect(sm.gain); l3.start();
      const h = [1319, 1976, 2637].map(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(sm); o.start(); return o; });
      // acorde grave
      const pg = ctx.createGain(); pg.gain.value = 0.0001; pg.connect(sfxBus);
      const pm = ctx.createBiquadFilter(); pm.type = 'lowpass'; pm.frequency.value = 700; pm.connect(pg);
      const p = [110, 164.8, 220, 261.6].map((f, i) => { const o = ctx.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = f * (1 + i * 0.0006); o.connect(pm); o.start(); return o; });
      jrAirNodes = { cg, am, cb, s1, l1, lg, wg, nb, s2, l2, l2g, sg, sm, l3, h, pg, pm, p };
    }
    const t = ctx.currentTime, n = jrAirNodes;
    n.cg.gain.setTargetAtTime(Math.max(0.0001, night), t, 0.5);
    n.wg.gain.setTargetAtTime(Math.max(0.0001, wind), t, 0.45);
    n.sg.gain.setTargetAtTime(Math.max(0.0001, shim), t, 0.5);
    n.pg.gain.setTargetAtTime(Math.max(0.0001, pad), t, 0.6);
    n.nb.frequency.setTargetAtTime(500 + Math.min(1, wind * 40) * 700, t, 0.5);
  }
  /** Nota de flauta ao longe: soprada, com vibrato leve e passada por um passa-baixa. cut = momento do corte seco. */
  function jrFlute(f, at, dur, vol, cut) {
    const t = ctx.currentTime + at;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(sfxBus);
    const g = ctx.createGain(); g.connect(lp);
    bye(g, t + dur + 0.4); bye(lp, t + dur + 0.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setTargetAtTime(vol * 0.78, t + 0.05, 0.12);
    if (cut) { g.gain.setValueAtTime(vol * 0.78, t + cut - 0.01); g.gain.linearRampToValueAtTime(0.0001, t + cut); }
    else g.gain.setTargetAtTime(0.0001, t + dur, 0.07);
    const end = t + (cut || dur) + 0.3;
    const o1 = osc('triangle', f, t, end, g), o2 = osc('sine', f * 2, t, end, g);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.4;
    const vg = ctx.createGain(); vg.gain.value = f * 0.006;
    vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    vib.start(t + 0.15); vib.stop(end + 0.05);
    bye(vib, end + 0.1);
    // sopro
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 3; bp.Q.value = 1.6;
    const bg = ctx.createGain(); bg.gain.setValueAtTime(vol * 0.35, t); bg.gain.exponentialRampToValueAtTime(0.0005, t + 0.3);
    bp.connect(bg); bg.connect(lp);
    bye(bp, t + 0.5); bye(bg, t + 0.5);
    noise(t, 0.3, bp);
  }
  /** Festival ao longe: frase de flauta, sinos e um tambor surdo; a última nota é cortada no meio. */
  function jirachiFestival() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const notes = [[587.3, 0.2, 0.34], [740, 0.52, 0.34], [880, 0.84, 0.46], [740, 1.32, 0.3], [659.3, 1.64, 0.34], [587.3, 2.0, 0.46], [659.3, 2.5, 0.3], [880, 2.82, 0.9]];
    notes.forEach(([f, at, d], i) => jrFlute(f, at, d, 0.016, i === notes.length - 1 ? 0.32 : 0));
    [[1174.7, 0.2], [1760, 0.84], [1480, 1.64], [1174.7, 2.5]].forEach(([f, at]) => glass(f, 1.6, 0.007, at));
    [0.2, 0.98, 1.76, 2.54].forEach(at => { tone('sine', 98, 62, 0.22, 0.012, at); hiss(0.06, 0.006, 'lowpass', 500, 300, at, 1); });
    [0.5, 1.3, 2.1, 2.9].forEach(at => hiss(0.05, 0.005, 'highpass', 6000, 5000, at, 0.8));
  }
  /** A música corta: um sopro de ar e o silêncio. */
  function jirachiHush() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.7, 0.012, 'bandpass', 1100, 420, 0, 0.9);
    tone('sine', 110, 74, 0.5, 0.012);
  }
  /** Uma lanterna de papel se apaga: sopro curto. */
  function jirachiPuff(r) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.2, 0.012, 'bandpass', 1500 + (r % 5) * 220, 650, 0, 0.9);
    tone('sine', 520 - (r % 6) * 28, 300, 0.14, 0.005);
  }
  /** Faixa do cometa crescendo no céu: varredura fina que sobe. */
  function jirachiBand() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(3.6, 0.01, 'highpass', 1800, 7200, 0, 0.7);
    tone('sine', 880, 1760, 3.4, 0.006);
    tone('sine', 1319, 2637, 3.6, 0.004, 0.3);
  }
  /** Batida do casulo: pulso grave com brilho. */
  function jirachiPulse(k) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 72, 46, 0.6, 0.05);
    hiss(0.4, 0.008, 'lowpass', 420, 180, 0, 1);
    glass(1046.5 * (1 + k * 0.125), 1.6, 0.01, 0.04);
  }
  /** Camada do casulo se abrindo: cristal que range, papel que dobra e uma nota. */
  function jirachiPetal(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.1, 0.014, 'bandpass', 900 + i * 260, 2500 + i * 200, 0, 4);
    tone('triangle', 400 + i * 70, 900 + i * 120, 1.3, 0.011);
    glass(JR_PENT[i % 6] * 1.0, 2.2, 0.014, 0.1);
    for (let k = 0; k < 5; k++) hiss(0.05, 0.008, 'highpass', 4000 + k * 400, 3000, 0.15 + k * 0.17, 1.2);
  }
  /** Uma lanterna acende (com estrela): risco, vidro e nota quente. */
  function jirachiLight(i) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(0.25, 0.02, 'highpass', 3000, 6200, 0, 0.9);
    glass(JR_PENT[i % 6] * 1.0, 1.6, 0.012, 0.03);
    const f = 523.3 * [1, 1.125, 1.25, 1.5, 1.667][i % 5];
    tone('sine', f, f * 1.003, 1.0, 0.016, 0.02);
  }
  /** Jirachi sobe do casulo: harpa em escala ascendente e um sopro de luz. */
  function jirachiRise() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [392, 523.3, 659.3, 784, 1046.5, 1318.5, 1568].forEach((f, i) => glass(f, 2.2, 0.011, i * 0.12));
    tone('sine', 261.6, 392, 2.8, 0.02);
    tone('triangle', 130.8, 196, 2.8, 0.012);
    hiss(1.8, 0.016, 'bandpass', 700, 3200, 0, 0.8);
  }
  /** As fitas se desenrolam: três deslizes de seda. */
  function jirachiRibbon() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 3; i++) hiss(0.9, 0.012, 'bandpass', 1800 + i * 250, 4600, i * 0.2, 1.4);
    tone('sine', 1568, 2093, 0.9, 0.005, 0.1);
  }
  /** Bocejo: sopro longo e um piadinho fino. */
  function jirachiYawn() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.1, 0.03, 'bandpass', 900, 520, 0, 1.2);
    tone('sine', 280, 220, 0.6, 0.01, 0.15);
    tone('sine', 1400, 900, 0.24, 0.012, 0.75);
  }
  /** Giro no ar: vento que sobe e um trinado de sinos. */
  function jirachiSpin() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.5, 0.028, 'bandpass', 500, 3200, 0, 1.1);
    [1318.5, 1568, 1976, 2349, 1976, 1568, 1318.5, 1568].forEach((f, i) => tone('sine', f, f, 0.5, 0.007, 0.06 + i * 0.09));
  }
  /** Um grupo de bilhetes se solta dos fios: papel que bate e um sino. */
  function jirachiRelease(g) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let k = 0; k < 6; k++) hiss(0.05, 0.013, 'highpass', 3500 + k * 300, 2500, k * 0.05, 1.5);
    glass(JR_PENT[g % 6] * 1.5, 1.6, 0.009, 0.05);
  }
  /** Desenho de luz aparecendo num bilhete. */
  function jirachiIcon(g) {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass([1568, 1760, 2093, 2349, 1976, 2637][g % 6], 1.0, 0.009);
    tone('sine', [784, 880, 1046.5, 1175, 988, 1319][g % 6], 0, 0.7, 0.006);
  }
  /** Os desenhos viram pontinhos e somem: cintilar em cascata. */
  function jirachiMotes() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 16; i++) { const f = 2000 + ((i * 7919) % 3100); tone('sine', f, f * 0.98, 0.14, 0.004, i * 0.09); }
    hiss(1.6, 0.01, 'highpass', 4800, 8000, 0, 0.8);
  }
  /** Jirachi abre um olho: vidro agudo e um zumbido manso. */
  function jirachiEye() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    glass(1760, 2.6, 0.014);
    tone('sine', 220, 233, 2.2, 0.012);
    tone('sine', 330, 349, 2.0, 0.008, 0.1);
    hiss(0.7, 0.01, 'highpass', 5000, 8000, 0, 0.9);
  }
  /** Passo do jogador no palco. */
  function jirachiStep() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 130, 85, 0.13, 0.03);
    hiss(0.09, 0.02, 'lowpass', 520, 250, 0, 1);
  }
  /** O sonho é interrompido: queda grave, silêncio de lanternas e um fio de som esticado. */
  function jirachiAlert() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    tone('sine', 120, 38, 1.3, 0.07);
    hiss(0.5, 0.05, 'lowpass', 1300, 100, 0, 1);
    tone('sine', 1500, 2400, 0.9, 0.012);
    tone('sine', 2000, 3200, 0.9, 0.008, 0.05);
  }
  /** Bilhetes formando a estrela: cinco notas subindo. */
  function jirachiStar() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => glass(f, 1.8, 0.012, i * 0.3));
    hiss(1.6, 0.012, 'highpass', 3000, 7000, 0, 0.8);
  }
  /** A estrela vira cinco fitas de luz. */
  function jirachiDefend() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    hiss(1.6, 0.03, 'bandpass', 600, 5200, 0, 0.9);
    [220, 329.6, 392, 523.3].forEach((f, i) => glass(f, 3.2, 0.012, 0.05 + i * 0.07));
    tone('sine', 110, 98, 2.6, 0.03);
  }
  /** A música do festival volta: grave, espaçada, com sinos baixos e um bumbo surdo. */
  function jirachiMusicBack() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    [[293.7, 0, 1.3], [370, 1.3, 1.3], [440, 2.6, 1.7], [370, 4.3, 1.4], [329.6, 5.6, 2.0]].forEach(([f, at, d]) => jrFlute(f, at, d, 0.02, 0));
    [[146.8, 0], [185, 1.3], [220, 2.6], [185, 4.3], [164.8, 5.6]].forEach(([f, at]) => glass(f, 2.8, 0.01, at + 0.02));
    for (let i = 0; i < 6; i++) { tone('sine', 62, 44, 0.4, 0.028, i * 1.3 + 0.1); }
  }
  /** Fitas viram pontos que correm pelo friso: cintilar circular. */
  function jirachiRing() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    for (let i = 0; i < 12; i++) tone('sine', 1800 + i * 170, 1800 + i * 170, 0.24, 0.006, i * 0.2);
    hiss(2.6, 0.012, 'highpass', 3500, 7500, 0, 0.8);
  }
  /** Sino de festa, uma única vez. */
  function jirachiBell() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    const f = 174.6, t = ctx.currentTime;
    [[1, 1], [2.0, 0.6], [2.76, 0.45], [5.4, 0.2], [8.9, 0.08]].forEach(([r, m], k) => {
      const g = ctx.createGain(); g.connect(sfxBus);
      bye(g, t + 6);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 * m, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 4.6 / (1 + k * 0.45));
      osc('sine', f * r, t, t + 5, g);
    });
    glass(1396.9, 2.4, 0.012, 0.01);
  }
  /** A música de luta entra: batida surda e luz subindo. */
  function jirachiStart() {
    if (!ctx || settings.muted || settings.sfx <= 0) return;
    INST.kick(ctx.currentTime, 0.9, sfxBus);
    tone('sine', 65, 45, 0.6, 0.04);
    hiss(0.9, 0.03, 'bandpass', 400, 3000, 0, 0.9);
    glass(880, 2.0, 0.012, 0.05);
  }

  /** Corta todas las camas de ambiente de jefes (al acabar la run no deben seguir sonando en el menú). */
  function stopBeds() {
    for (const f of [mewAirStop, labAirStop, seaAirStop, skyAirStop, celebiAirStop, enteiAirStop, raikouAirStop, suicuneAirStop,
                     hoohAirStop, moltresAirStop, articunoAirStop, zapdosAirStop, kyogreAirStop, groudonAirStop, regirockAirStop, regiceAirStop, registeelAirStop, latiAirStop, jirachiAirStop]) {
      try { f(); } catch (e) { /* una cama rota no impide cortar las demás */ }
    }
  }

  return {
    jirachiAir, jirachiFestival, jirachiHush, jirachiPuff, jirachiBand, jirachiPulse, jirachiPetal, jirachiLight, jirachiRise, jirachiRibbon, jirachiYawn, jirachiSpin, jirachiRelease, jirachiIcon, jirachiMotes, jirachiEye, jirachiStep, jirachiAlert, jirachiStar, jirachiDefend, jirachiMusicBack, jirachiRing, jirachiBell, jirachiStart,
    latiAir, latiBell, latiGondola, latiOrb, latiReverse, latiShadow, latiReflect, latiTilt, latiEmerge, latiCry, latiLook, latiGust, latiStreak, latiFly, latiBrake, latiApproach, latiTouch, latiGlow, latiOrbit, latiSplit, latiCross, latiGrooves, latiLink, latiLean, latiTuck, latiPulse, latiRipple, latiStart,
    registeelAir, registeelMark, registeelFlow, registeelSink, registeelCrack, registeelSeam, registeelOpen, registeelQuake, registeelRise, registeelGlint, registeelClack, registeelLand, registeelDot, registeelPulse, registeelFlex, registeelGong, registeelRattle, registeelSlide, registeelSlam, registeelEyes, registeelOut, registeelStart, registeelStep,
    regiceAir, regiceBreath, regiceCrystal, regiceCrack, regicePulse, regiceShard, regiceQuake, regiceSlide, regiceGlow, regiceSheen, regicePlates, regiceRise, regiceDot, regiceTinkle, regiceBlink, regiceCrystals, regiceFrost, regiceChime, regiceLower, regiceStart, regiceStep,
    regirockAir, regirockSand, regirockRoll, regirockGlyph, regirockSweep, regirockRumble, regirockPebble, regirockGrind, regirockFit, regirockOpen, regirockRise, regirockLock, regirockDot, regirockEyes, regirockSwap, regirockStomp, regirockRoar, regirockOut, regirockDust, regirockStep, regirockDrums,
    groudonAir, groudonPebble, groudonTremor, groudonCrack, groudonShift, groudonFlash, groudonRise, groudonDebris, groudonStomp, groudonRoar, groudonBeam, groudonClaw, groudonChunk, groudonBreath, groudonWave, groudonDrums,
    stopBeds, kyogreAir, kyogreHush, kyogreTremor, kyogreGlint, kyogreColumn, kyogreShadow, kyogreSplash, kyogreEmerge, kyogreSurge, kyogreThunder, kyogrePulse, kyogreArch, kyogreCall,
    zapdosAir, zapdosThunder, zapdosCrackle, zapdosStrike, zapdosFlap, zapdosPass, zapdosDive, zapdosLand, zapdosScreech, zapdosCall,
    music, sfx, setVolume, toggleMute, unlock, debugMeter, debugStream, labAir, seaAir, skyAir, mewAir, mewNote, mewSpark, mewOrb, mewClose, mewAppear, mewWhoosh, mewEcho, mewBlink, mewPulse, mewOpen, mewGlow, mewStep, celebiAir, celebiChirp, celebiBird, celebiTick, celebiRewind, celebiShimmer, celebiPortal, celebiOut, celebiBloom, celebiEra, celebiWave, celebiRing, celebiDust,
    enteiAir, enteiThud, enteiPop, enteiRoar, enteiBeat, enteiChime, enteiStep, enteiShatter, enteiSnort,
    raikouAir, raikouThunder, raikouZap, raikouThump, raikouRoar, raikouDash, raikouSkid,
    suicuneAir, suicuneChime, suicuneStep, suicuneSpread, suicunePurify, suicuneLand, suicuneDrip, suicuneCall,
    hoohAir, hoohThunder, hoohCalm, hoohChime, hoohFeather, hoohGold, hoohShaft, hoohRainbow, hoohFlap, hoohGust, hoohLand, hoohCall, hoohDissolve,
    articunoAir, articunoGust, articunoFlap, articunoFlash, articunoScreech, articunoFreeze, articunoChime, articunoCall, articunoLand, articunoDrop,
    moltresAir, moltresBeat, moltresCrack, moltresErupt, moltresScreech, moltresRoll, moltresPass, moltresFlap, moltresGust, moltresLand, moltresCall, moltresHalo,
    /** ¿Ya puede sonar? (el navegador sólo deja tras tocar algo, salvo excepciones) */
    canPlay() { return !!ctx && ctx.state === 'running'; },
    get settings() { return settings; },
    get running() { return !!ctx && ctx.state === 'running'; },
    get track() { return current && current.name; }
  };
})();
