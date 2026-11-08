/* ============ run-chrome.js — HUD R2 (topbar DOM sobre el canvas) ============ */
G.RunChrome = (() => {
  let root, xpFill, nameEl, lvlEl, hpFill, hpTxt, clockEl, metaEl, wxEl, hyperEl, bossWrap, bossFill, bossName;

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
  }

  function clockText(st) {
    if (G.Coop && G.Coop.pvp && !G.Coop.pvpArena)
      return 'ARENA · ' + G.U.mmss(Math.max(0, G.Coop.AT - st.time));
    const winAt = G.Tiers && G.Tiers.winArena();
    if (winAt && G.Judgment && G.Judgment.active && !G.Judgment.cinematic)
      return G.U.mmss(st.time) + ' · ' + G.U.mmss(G.Judgment.arenaT) + ' / ' + G.U.mmss(winAt);
    const finale = G.Tiers && G.Tiers.finaleAt && G.Tiers.finaleAt();
    if (finale && G.RegionBoss && G.RegionBoss.active && !G.RegionBoss.cinematic)
      return (G.RegionBoss.bossName || 'MEWTWO').toUpperCase() + ' · ' + G.U.mmss(G.RegionBoss.arenaT);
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
      if (pl.megaStone && pl.dex === pl.megaStone.dex && pl.form !== 'mega') {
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

  function update(pl, st) {
    if (!pl || !st) return;
    ensure();
    if (!root || root.classList.contains('hidden')) return;

    const xpF = G.U.clamp(pl.xp / pl.xpNext, 0, 1);
    if (xpFill) xpFill.style.width = (xpF * 100).toFixed(1) + '%';

    if (nameEl) nameEl.textContent = (pl.form === 'mega' && G.Mega) ? G.Mega.formName(pl.dex) : pl.mon.name;
    if (lvlEl) lvlEl.textContent = 'Nv. ' + pl.level;
    const hpR = G.U.clamp(pl.hp / pl.maxHp, 0, 1);
    if (hpFill) hpFill.style.width = (hpR * 100).toFixed(1) + '%';
    if (hpTxt) hpTxt.textContent = Math.ceil(pl.hp) + ' / ' + Math.round(pl.maxHp);

    if (clockEl) clockEl.textContent = clockText(st);
    if (metaEl) metaEl.textContent = metaLine(pl);

    if (hyperEl) {
      const hyper = G.Tiers && G.Tiers.hyper && G.Tiers.hyper();
      const sprint = G.Tiers && G.Tiers.sprint && G.Tiers.sprint();
      hyperEl.classList.toggle('hidden', !hyper && !sprint);
      if (hyper && sprint) hyperEl.textContent = 'HYPER · SPRINT · ';
      else if (sprint) hyperEl.textContent = 'SPRINT · ';
      else hyperEl.textContent = 'HYPER · ';
    }

    const wx = G.Weather && G.Weather.current;
    if (wxEl) {
      if (!wx) {
        wxEl.classList.add('hidden');
      } else {
        wxEl.classList.remove('hidden');
        const col = wx.color || '#8fa3c4';
        wxEl.style.color = col;
        wxEl.innerHTML = (G.Icons ? G.Icons.html(wx.icon, 18) : '') +
          '<span>' + wx.name.toUpperCase() + ' · ' + Math.ceil(wx.left) + 's</span>';
      }
    }

    const boss = G.EnemyMgr && G.EnemyMgr.all().find(e => e.boss && !e.dead);
    if (bossWrap) {
      if (!boss) {
        bossWrap.classList.add('hidden');
      } else {
        bossWrap.classList.remove('hidden');
        if (bossFill) bossFill.style.width = (G.U.clamp(boss.hp / boss.maxHp, 0, 1) * 100).toFixed(1) + '%';
        if (bossName) bossName.textContent = boss.name.toUpperCase();
        const bar = bossWrap.querySelector('.run-boss-bar');
        if (bar) {
          bar.querySelectorAll('.run-boss-mark').forEach(m => m.remove());
          if (boss.finale) {
            [70, 35].forEach(p => {
              const m = document.createElement('span');
              m.className = 'run-boss-mark';
              m.style.left = p + '%';
              bar.appendChild(m);
            });
          }
        }
      }
    }
  }

  return { show, hide, visible, update };
})();
