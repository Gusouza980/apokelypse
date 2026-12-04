/* ============ run-chrome.js — HUD R2 (topbar DOM sobre el canvas) ============ */
G.RunChrome = (() => {
  let root, xpFill, nameEl, lvlEl, hpFill, hpTxt, clockEl, metaEl, wxEl, hyperEl, bossWrap, bossFill, bossName, pumpEl, pumpN, candyEl, candyN, xmEl, xmN, xmSnow, xmIc, xmGo = null;

  function $(id) { return document.getElementById(id); }

  function ensure() {
    if (root) return;
    root = $('run-chrome');
    if (!root) return;
    xpFill = $('run-xp-fill');
    nameEl = $('run-chrome-name');
    lvlEl = $('run-chrome-lvl');
    hpFill = $('run-chrome-hp-fill');
    hpTxt = $('run-chrome-hp-txt');
    clockEl = $('run-chrome-clock');
    metaEl = $('run-chrome-meta');
    wxEl = $('run-chrome-wx');
    hyperEl = $('run-chrome-hyper');
    bossWrap = $('run-boss');
    bossFill = $('run-boss-fill');
    bossName = $('run-boss-name');
    pumpEl = $('run-chrome-pump');
    pumpN = $('run-chrome-pump-n');
    candyEl = $('run-chrome-candy');
    candyN = $('run-chrome-candy-n');
    xmEl = $('run-chrome-xmas');
    xmN = $('run-chrome-xmas-n');
    xmSnow = $('run-chrome-xmas-snow');
    xmIc = $('run-chrome-xmas-ic');
  }

  function clockText(st) {
    if (G.Coop && G.Coop.pvp && !G.Coop.pvpArena)
      return 'ARENA · ' + G.U.mmss(Math.max(0, G.Coop.AT - st.time));
    const winAt = G.Tiers && G.Tiers.winArena();
    if (winAt && G.Judgment && G.Judgment.active && !G.Judgment.cinematic)
      return G.U.mmss(st.time) + ' · ' + G.U.mmss(G.Judgment.arenaT) + ' / ' + G.U.mmss(winAt);
    const finale = G.Tiers && G.Tiers.finaleAt && G.Tiers.finaleAt();
    if (finale && G.RegionBoss && G.RegionBoss.active && !G.RegionBoss.cinematic) {
      const raw = G.RegionBoss.bossName || 'MEWTWO';
      const label = G.T ? G.T(raw) : raw;
      return label.toUpperCase() + ' · ' + G.U.mmss(G.RegionBoss.arenaT);
    }
    if (finale) return G.U.mmss(st.time) + ' / ' + G.U.mmss(finale);
    if (G.Tiers && G.Tiers.sprint && G.Tiers.sprint() && G.Tiers.hasJudgment() && G.Judgment && !G.Judgment.active)
      return G.U.mmss(st.time) + ' / ' + G.U.mmss(G.Tiers.SPRINT_AT || 60);
    const cap = G.Tiers && G.Tiers.cap();
    return cap ? G.U.mmss(st.time) + ' / ' + G.U.mmss(cap) : G.U.mmss(st.time);
  }

  function metaLine(pl) {
    const diff = G.Tiers && G.Tiers.name();
    const biome = G.World && G.World.biomeName ? G.World.biomeName().toUpperCase() : '';
    let line = (diff ? diff.toUpperCase() + '  ·  ' : '') + biome + '  ·  ' + pl.kills + ' DERROTADOS  ·  ' + pl.coins + ' MONEDAS';
    const coop = G.Coop && G.Coop.active;
    if (G.Mega && !coop && !(G.Coop && G.Coop.pvp) && G.Mega.speciesForRoot(G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex).length) {
      const root = G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex;
      line += '  ·  ' + G.T('Vínculo') + ' ' + Math.floor(G.Mega.bond01(root) * 100) + '%';
      if (G.Mega.stoneFitsPlayer(pl) && pl.form !== 'mega') {
        line += '  ·  ' + G.I18n.f('Mega {x}/100', Math.min(100, pl.megaKills || 0));
      }
    }
    return line;
  }

  function show() {
    ensure();
    if (!root) return;
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
  }

  function hide() {
    ensure();
    if (!root) return;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
  }

  function visible() {
    ensure();
    return root && !root.classList.contains('hidden');
  }

  // Escribir en el DOM cada fotograma fuerza estilo/layout aunque el valor no cambie: sólo se toca si cambió.
  function setT(el, v) { if (el._t !== v) { el._t = v; el.textContent = v; } }
  function setW(el, v) { if (el._w !== v) { el._w = v; el.style.width = v; } }
  function setBg(el, v) { if (el._b !== v) { el._b = v; el.style.background = v; } }
  function update(pl, st) {
    if (!pl || !st) return;
    ensure();
    if (!root || root.classList.contains('hidden')) return;

    const xpF = G.U.clamp(pl.xp / pl.xpNext, 0, 1);
    if (xpFill) setW(xpFill, (xpF * 100).toFixed(1) + '%');

    if (nameEl) {
      setT(nameEl, (pl.form === 'mega' && G.Mega)
        ? G.Mega.formName(pl.megaStone ? pl.megaStone.dex : pl.dex) : pl.mon.name);
    }
    if (lvlEl) setT(lvlEl, 'Nv. ' + pl.level);
    const hpR = G.U.clamp(pl.hp / pl.maxHp, 0, 1);
    if (hpFill) setW(hpFill, (hpR * 100).toFixed(1) + '%');
    if (hpTxt) setT(hpTxt, Math.ceil(pl.hp) + ' / ' + Math.round(pl.maxHp));

    if (clockEl) setT(clockEl, clockText(st));
    if (metaEl) setT(metaEl, metaLine(pl));
    if (pumpN) setT(pumpN, String(G.Season && G.Season.pumpkins ? G.Season.pumpkins(pl) : (pl.pumpkins | 0)));
    if (pumpEl && G.T) pumpEl.title = G.T('Calabazas de esta partida');
    if (candyN) setT(candyN, String(G.Season && G.Season.candy ? G.Season.candy(pl) : (pl.candy | 0)));
    if (candyEl && G.T) candyEl.title = G.T('Bastones de caramelo de esta partida');
    // Run de Navidad: luces del árbol encendidas y nivel de la Nevasca.
    if (xmEl) {
      const XR = G.XmasRun, xr = !!(XR && XR.running());
      xmEl.classList.toggle('hidden', !xr);
      if (xr) {
        const s = XR.state();
        if (xmIc && !xmIc.src && XR.orbIcon) xmIc.src = XR.orbIcon();
        setT(xmN, s.lit + '/' + s.goal);
        // Con las 5 luces en la mano: destaca y pide llevárselas a Stantler.
        if (!xmGo) {
          xmGo = document.createElement('span');
          xmGo.className = 'rx-go';
          const lights = xmEl.querySelector('.rx-lights');
          if (lights) lights.after(xmGo); else xmEl.appendChild(xmGo);
        }
        if (s.ready) setT(xmGo, G.T('¡Entrégalas!'));
        xmEl.classList.toggle('done', !!s.ready);
        xmEl.classList.toggle('hot', !s.ready && !!(s.light && s.light.p > 0));
        setW(xmSnow, Math.round(s.snow * 100) + '%');
        const tt = (s.ready ? G.T('¡Tienes las 5 luces! Llévaselas a Stantler, en el pueblo.') : G.T('Luces del árbol en tus manos')) +
          ' · ' + G.T('Nevasca') + ' ' + Math.round(s.snow * 100) + '%';
        if (xmEl.title !== tt) xmEl.title = tt;
      }
    }

    if (hyperEl) {
      const hyper = G.Tiers && G.Tiers.hyper && G.Tiers.hyper();
      const ultra = G.Tiers && G.Tiers.ultra && G.Tiers.ultra();
      const sprint = G.Tiers && G.Tiers.sprint && G.Tiers.sprint();
      hyperEl.classList.toggle('hidden', !hyper && !ultra && !sprint);
      hyperEl.classList.toggle('run-ultra', !!ultra);
      if (ultra && sprint) setT(hyperEl, 'ULTRA · SPRINT · ');
      else if (ultra) setT(hyperEl, 'ULTRA · ');
      else if (hyper && sprint) setT(hyperEl, 'HYPER · SPRINT · ');
      else if (sprint) setT(hyperEl, 'SPRINT · ');
      else setT(hyperEl, 'HYPER · ');
    }

    const wx = G.Weather && G.Weather.current;
    if (wxEl) {
      if (!wx) {
        wxEl.classList.add('hidden');
      } else {
        wxEl.classList.remove('hidden');
        const col = wx.color || '#8fa3c4';
        if (wxEl._c !== col) { wxEl._c = col; wxEl.style.color = col; }
        // innerHTML recreaba un <img> cada fotograma: sólo cuando cambia el segundo o el clima.
        const wkey = wx.icon + '|' + wx.name + '|' + Math.ceil(wx.left);
        if (wxEl._k !== wkey) {
          wxEl._k = wkey;
          wxEl.innerHTML = (G.Icons ? G.Icons.html(wx.icon, 18) : '') +
            '<span>' + wx.name.toUpperCase() + ' · ' + Math.ceil(wx.left) + 's</span>';
        }
      }
    }

    const allBoss = [];
    if (G.EnemyMgr) for (const e of G.EnemyMgr.all()) if (e.boss && !e.dead && !e.cineHide && !e.cineXform) allBoss.push(e);
    const finales = allBoss.filter(e => e.finale);
    // Luta dupla da fenda (Latios e Latias): uma barra para cada um.
    const duo = allBoss.filter(e => e.legend && e.riftBossDex);
    const shown = finales.length >= 2 ? finales : duo.length >= 2 ? duo.slice(0, 2) : (allBoss[0] ? [allBoss[0]] : []);
    if (bossWrap) {
      if (!shown.length) {
        bossWrap.classList.add('hidden');
      } else {
        bossWrap.classList.remove('hidden');
        let extra = bossWrap.querySelector('.run-boss-bar.tao-2');
        if (shown.length < 2 && extra) extra.remove();
        if (shown.length >= 2 && !extra) {
          extra = document.createElement('div');
          extra.className = 'run-boss-bar tao-2';
          extra.innerHTML = '<i></i><span class="run-boss-name"></span>';
          bossWrap.appendChild(extra);
        }
        const bars = [bossWrap.querySelector('.run-boss-bar:not(.tao-2)')];
        if (shown.length >= 2) bars.push(bossWrap.querySelector('.run-boss-bar.tao-2'));
        shown.forEach((ent, i) => {
          const bar = bars[i];
          if (!bar) return;
          const fill = bar.querySelector('i');
          const name = bar.querySelector('.run-boss-name');
          if (fill) {
            setW(fill, (G.U.clamp(ent.hp / ent.maxHp, 0, 1) * 100).toFixed(1) + '%');
            const bossGrad = G.Season && G.Season.paint && G.Season.paint('bossGrad', '');
            setBg(fill, ent.tao === 'reshiram' ? '#ffb199' : ent.tao === 'zekrom' ? '#9ec4ff'
              : ent.tao === 'white' ? '#f2f4ff' : ent.tao === 'black' ? '#9ec8ff' : ent.gmax ? '#ff4d6d' : (bossGrad || '#ffcb3d'));
          }
          if (name) setT(name, (G.T ? G.T(ent.name) : ent.name).toUpperCase());
          // Delibird Gigamax (Run de Navidad): barra "Dynamax" más alta y rosada, sólo visual, y el aviso
          // de la protección de energía (resiste Roca, Fuego, Eléctrico y Acero: region-boss.js DEL_RESIST).
          const gk = ent.gmax ? 1 : 0;
          if (bar._g !== gk) {
            bar._g = gk;
            bar.style.height = gk ? '16px' : '';
            bar.style.boxShadow = gk ? '0 0 0 2px rgba(255,111,168,.55), 0 0 10px rgba(255,42,92,.45)' : '';
            if (name) name.style.lineHeight = gk ? '16px' : '';
            let hint = bossWrap.querySelector('.run-boss-gmax');
            if (gk && !hint) {
              hint = document.createElement('div');
              hint.className = 'run-boss-gmax';
              hint.style.cssText = 'display:flex;justify-content:flex-end;align-items:center;gap:3px;margin-top:4px;font-size:9px;font-weight:700;color:#ffd0e0;text-shadow:0 1px 0 #000';
              hint.innerHTML = '<span style="margin-right:3px">' + (G.T ? G.T('Protección Dynamax') : 'Protección Dynamax') + '</span>' +
                (G.Icons ? ['rock', 'fire', 'electric', 'steel'].map(t => G.Icons.html('type:' + t, 12)).join('') : '');
              bossWrap.appendChild(hint);
            } else if (!gk && hint) hint.remove();
          }
          const marks = !ent.finale ? [] : (ent.gates && ent.gates.length === 1)
            ? [Math.round(ent.gates[0] * 100)] : [70, 35];
          // Las marcas sólo se rehacen si cambian (antes: borrar y crear nodos en cada fotograma).
          const mkey = marks.join(',');
          if (bar._m !== mkey) {
            bar._m = mkey;
            bar.querySelectorAll('.run-boss-mark').forEach(m => m.remove());
            for (const p of marks) {
              const m = document.createElement('span');
              m.className = 'run-boss-mark';
              m.style.left = p + '%';
              bar.appendChild(m);
            }
          }
        });
      }
    }
    if (G.DmgMeter) G.DmgMeter.paint(pl);
  }

  return { show, hide, visible, update };
})();
