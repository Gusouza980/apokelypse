/* dev-perf-lab.js — painel do "Laboratório de desempenho" (só ?dev, modo na tela de dificuldade).
 * Botões para gerar hordas, ficar invulnerável, trocar teto e qualidade e medir 10 s com G.Perf.
 * Só desenha DOM e chama ganchos de teste; não altera regras do jogo fora do modo. Run não conta
 * (devTest). Textos em português direto: é ferramenta de desenvolvimento, não UI do jogador.
 */
G.DevPerfLab = (() => {
  let box = null, timer = 0, measuring = false;
  const opt = { ai: true, immortal: true, species: 1 };
  let pool = [], poolN = 0;
  const MAX_ENEMIES = 400;

  const CSS = `
#perf-lab{position:fixed;left:8px;bottom:8px;z-index:60;width:260px;max-height:calc(100vh - 16px);overflow-y:auto;overscroll-behavior:contain;background:rgba(14,16,24,.92);color:#e8ecff;font:11px/1.35 system-ui,sans-serif;border:1px solid #4a5280;border-radius:8px;padding:6px 8px;pointer-events:auto}
#perf-lab.min{width:auto}
#perf-lab.min .pl-body{display:none}
#perf-lab h4{margin:0;font-size:11px;display:flex;justify-content:space-between;align-items:center;cursor:pointer}
#perf-lab .pl-sec{margin-top:4px;border-top:1px solid #2c3254;padding-top:3px}
#perf-lab .pl-row{display:flex;flex-wrap:wrap;gap:3px;margin-top:2px}
#perf-lab button{padding:1px 5px}
#perf-lab button{font:inherit;background:#2a3160;color:#fff;border:1px solid #5a64a8;border-radius:4px;padding:2px 6px;cursor:pointer}
#perf-lab button.on{background:#3f8f5a;border-color:#7fe0a0}
#perf-lab button:hover{filter:brightness(1.2)}
#perf-lab label{display:flex;align-items:center;gap:3px;margin-right:6px}
#perf-lab pre{margin:3px 0 0;white-space:pre-wrap;font:10px/1.3 ui-monospace,monospace;color:#bfe3ff}
`;

  function pl() { return G.Game && G.Game.player; }
  function lab() { return G.Game && G.Game.perfLab; }

  /** Conjunto fixo de `species` espécies diferentes (1 = só Rattata). Cada espécie usa várias folhas de
   *  sprite (Idle, Walk…), então muitas espécies ao mesmo tempo enchem o cache de folhas (teto 200). */
  function pickDex() {
    if (opt.species <= 1) return 19;
    if (poolN !== opt.species) {
      const list = (G.DEX || []).filter(d => d && d.dex <= 905 && d.dex !== 9999);
      pool = [];
      for (let i = 0; i < opt.species && list.length; i++) pool.push(list[Math.floor(Math.random() * list.length)].dex);
      poolN = opt.species;
    }
    return pool[Math.floor(Math.random() * pool.length)] || 19;
  }

  function spawn(n) {
    const p = pl();
    if (!p) return;
    const room = MAX_ENEMIES - G.EnemyMgr.count;
    n = Math.min(n, Math.max(0, room));
    for (let i = 0; i < n; i++) {
      const dex = pickDex();
      const def = { dex, name: 'Teste', hp: opt.immortal ? 1e7 : 200, spd: opt.ai ? 40 : 0, dmg: 0, xp: 0, behavior: 'chase' };
      const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 360;
      const e = new G.Enemy(def, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.7, { hp: 1, spd: 1, dmg: 1 });
      e.dmg = 0; e.xp = 0;
      if (!opt.ai) { e.spd = 0; e.stressDummy = true; }
      G.EnemyMgr.add(e);
    }
    refresh();
  }

  function spawnBoss() {
    const p = pl();
    if (!p) return;
    const def = { dex: 150, name: 'Mewtwo', hp: 5000, spd: 40, dmg: 0, xp: 0, behavior: 'chase' };
    const e = new G.Enemy(def, p.x + 220, p.y, { hp: 1, spd: 1, dmg: 1 }, true);
    e.dmg = 0; e.xp = 0;
    G.EnemyMgr.add(e);
    refresh();
  }

  function measure(secs) {
    if (measuring || !G.Perf || !G.Perf.on()) return;
    measuring = true;
    G.Perf.reset();
    const out = box.querySelector('.pl-out');
    let left = secs;
    out.textContent = 'medindo… ' + left + ' s';
    const iv = setInterval(() => {
      left--;
      if (left > 0) { out.textContent = 'medindo… ' + left + ' s'; return; }
      clearInterval(iv);
      measuring = false;
      const s = G.Perf.summary();
      s.ctx = {
        inimigos: G.EnemyMgr.count,
        ia: opt.ai, especies: opt.species,
        folhas: G.Sprites.count(), folhasMB: Math.round(G.Sprites.bytes() / 1048576),
        qualidade: G.Settings.get('quality'), fx: G.Settings.fx,
        teto: G.Spawner.CAP, spawnerNatural: !lab().noSpawn,
        segundos: secs
      };
      window.__perfLast = s;
      const txt = JSON.stringify(s);
      const copied = ' (window.__perfLast)';
      try { navigator.clipboard.writeText(txt).catch(() => { /* aba sem foco: use window.__perfLast */ }); } catch (e) { /* nada */ }
      const m = s.med || {}, q = s.p95 || {};
      out.textContent = 'ini ' + s.ctx.inimigos + copied
        + '\nene ' + m.ene + ' cmb ' + m.cmb + ' prj ' + m.prj + ' fx ' + m.fx
        + '\nysort ' + m.ysort + ' prjD ' + m.prjD + ' fxD ' + m.fxD
        + '\nquadro ' + m.frame + 'ms (p95 ' + q.frame + ') ~' + (m.frame ? Math.round(1000 / m.frame) : '?') + ' FPS · fxPre ' + m.fxPre + ' fxObj ' + ((s.ops || {}).fxObj)
        + '\nfx: part ' + m.fxPart + ' spr ' + m.fxSpr + ' txt ' + m.fxTxt + ' | ysSort ' + m.ysSort
        + '\nfolhas ' + s.ctx.folhas + ' (' + s.ctx.folhasMB + 'MB) soltas/quadro ' + ((s.ops || {}).sheetDrop || 0)
        + '\nitens ' + ((s.ops || {}).items) + ' parts ' + ((s.ops || {}).parts) + ' texts ' + ((s.ops || {}).texts)
        + '\np95 ene ' + q.ene + ' ysort ' + q.ysort + ' fxD ' + q.fxD
        + '\nlentos(>33ms) ' + s.slowPct + '%';
    }, 1000);
  }

  function btn(label, fn, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (cls) b.className = cls;
    b.onclick = () => { fn(b); };
    return b;
  }
  function row(parent, ...els) {
    const r = document.createElement('div');
    r.className = 'pl-row';
    els.forEach(e => r.appendChild(e));
    parent.appendChild(r);
    return r;
  }
  function check(label, key) {
    const l = document.createElement('label');
    const c = document.createElement('input');
    c.type = 'checkbox'; c.checked = opt[key];
    c.onchange = () => { opt[key] = c.checked; };
    l.appendChild(c); l.appendChild(document.createTextNode(label));
    return l;
  }
  function species() {
    const l = document.createElement('label');
    l.appendChild(document.createTextNode('Espécies diferentes '));
    const sel = document.createElement('select');
    [1, 8, 24, 48, 96, 200].forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
    sel.value = String(opt.species);
    sel.onchange = () => { opt.species = +sel.value; sel.style.outline = opt.species > 1 ? '2px solid #7fe0a0' : ''; };
    l.appendChild(sel);
    return l;
  }
  function section(body, title) {
    const s = document.createElement('div');
    s.className = 'pl-sec';
    const t = document.createElement('b');
    t.textContent = title;
    s.appendChild(t);
    body.appendChild(s);
    return s;
  }

  function refresh() {
    if (!box) return;
    const st = box.querySelector('.pl-stat');
    if (st) st.textContent = 'ini ' + G.EnemyMgr.count + ' · teto ' + G.Spawner.CAP + ' · folhas ' + G.Sprites.count() + '/' + Math.round(G.Sprites.bytes() / 1048576) + 'MB';
  }

  function open() {
    if (box || !/[?&]dev\b/.test(location.search)) return;
    if (!document.getElementById('perf-lab-css')) {
      const st = document.createElement('style');
      st.id = 'perf-lab-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    box = document.createElement('div');
    box.id = 'perf-lab';
    box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    const h = document.createElement('h4');
    h.innerHTML = '<span>Lab. de desempenho</span><span class="pl-stat"></span>';
    h.onclick = () => box.classList.toggle('min');
    box.appendChild(h);
    const body = document.createElement('div');
    body.className = 'pl-body';
    box.appendChild(body);

    let s = section(body, 'Horda');
    row(s, check('IA ligada', 'ai'), check('Imortais', 'immortal'), species());
    row(s, btn('+16', () => spawn(16)), btn('+32', () => spawn(32)), btn('+64', () => spawn(64)), btn('+128', () => spawn(128)),
      btn('Chefe', spawnBoss), btn('Limpar', () => { G.EnemyMgr.clear(); refresh(); }));

    s = section(body, 'Jogador');
    row(s, btn('Invulnerável', (b) => { const v = !lab().invuln; lab().setInvuln(v); b.classList.toggle('on', v); }));

    s = section(body, 'Spawner natural (liga/desliga e teto)');
    row(s, btn('Ligado', (b) => { const off = !lab().noSpawn; lab().setNoSpawn(off); b.textContent = off ? 'Desligado' : 'Ligado'; b.classList.toggle('on', !off); refresh(); }, 'on'));
    const caps = [['64 (padrão)', 0], ['96', 96], ['128', 128], ['192', 192], ['256', 256]];
    const capBtns = caps.map(([l, n], i) => btn(l, () => {
      G.Spawner.setCapDev(n);
      capBtns.forEach((b, j) => b.classList.toggle('on', j === i));
      refresh();
    }, i === 0 ? 'on' : ''));
    row(s, ...capBtns).title = 'Teto de inimigos do spawner natural (só vale com o spawner Ligado)';

    s = section(body, 'Qualidade');
    row(s, ...[['auto', 'Auto'], ['high', 'Alta'], ['mid', 'Média'], ['low', 'Baixa']].map(([k, l]) => btn(l, () => G.Settings.set('quality', k))),
      btn('FPS', () => G.Settings.set('fps', !G.Settings.get('fps'))));

    s = section(body, 'Medir');
    row(s, btn('Medir 10 s', () => measure(10)), btn('30 s', () => measure(30)));
    const out = document.createElement('pre');
    out.className = 'pl-out';
    out.textContent = 'ataque e se mexa durante a medição';
    s.appendChild(out);

    document.body.appendChild(box);
    refresh();
    timer = setInterval(refresh, 1000);
  }

  function close() {
    if (timer) { clearInterval(timer); timer = 0; }
    if (box) { box.remove(); box = null; }
    measuring = false;
    if (G.Spawner && G.Spawner.setCapDev) G.Spawner.setCapDev(0);
  }

  return { open, close };
})();
