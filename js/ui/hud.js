/* ============ hud.js — interfaz dentro del canvas ============
 * Se dibuja en coordenadas de PANTALLA (sin la transformación de cámara).
 */
G.HUD = (() => {
  const F = (w, s) => G.font(w, s);
  const C = (key, fallback) => (G.Season && G.Season.paint) ? G.Season.paint(key, fallback) : fallback;
  let allyHits = [];
  let touchPinnedTip = null;
  let touchListener = false;
  let radarCv = null, radarStamp = '', radarPl = null;

  function radarPick(v, fallback) {
    if (Array.isArray(v) && v.length) return v[0];
    if (typeof v === 'string' && v) return v;
    return fallback;
  }

  function radarColors() {
    const B = (G.Tiles && G.Tiles.BIOMES && G.Tiles.BIOMES[G.World.biome]) || {};
    return {
      floor: radarPick(B.floor, '#3e7a39'),
      wall: radarPick(B.wallTop, radarPick(B.wall, '#5d6e49')),
      liq: radarPick(B.liq, '#3b7fc6')
    };
  }

  /** Bitmap 64×64 del terreno alrededor del jugador. Sólo se rehace al andar ~64 px, al cambiar de bioma o de alcance. */
  function refreshRadarMap(pl, mapR) {
    if (pl !== radarPl) { radarStamp = ''; radarPl = pl; }
    const stamp = G.World.biome + '|' + Math.round(pl.x / 64) + '|' + Math.round(pl.y / 64) + '|' + mapR;
    if (radarCv && stamp === radarStamp) return radarCv;
    if (!radarCv) {
      radarCv = document.createElement('canvas');
      radarCv.width = 64;
      radarCv.height = 64;
    }
    const rctx = radarCv.getContext('2d');
    const col = radarColors();
    const prev = rctx.imageSmoothingEnabled;
    rctx.imageSmoothingEnabled = false;
    for (let j = 0; j < 64; j++) {
      for (let i = 0; i < 64; i++) {
        const x = pl.x + (i + 0.5) / 64 * mapR * 2 - mapR;
        const y = pl.y + (j + 0.5) / 64 * mapR * 2 - mapR;
        const k = G.World.kindAt(x, y);
        rctx.fillStyle = k === 'wall' ? col.wall : k === 'liquid' ? col.liq : col.floor;
        rctx.fillRect(i, j, 1, 1);
      }
    }
    rctx.imageSmoothingEnabled = prev;
    radarStamp = stamp;
    return radarCv;
  }

  function screenMouse(w, h) {
    const cv = document.getElementById('game');
    const r = cv ? cv.getBoundingClientRect() : { left: 0, top: 0, width: w, height: h };
    const m = G.Input.mouse();
    return {
      x: (m.x - r.left) * (w / (r.width || w)),
      y: (m.y - r.top) * (h / (r.height || h))
    };
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    if (!text) return [];
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const tryLine = line ? line + ' ' + word : word;
      if (ctx.measureText(tryLine).width <= maxW) {
        line = tryLine;
        continue;
      }
      if (line) {
        lines.push(line);
        line = word;
      } else {
        let cut = word;
        while (cut.length > 1 && ctx.measureText(cut + '…').width > maxW) cut = cut.slice(0, -1);
        lines.push(cut + (cut.length < word.length ? '…' : ''));
        line = '';
      }
      if (lines.length >= maxLines) break;
    }
    if (line && lines.length < maxLines) lines.push(line);
    if (lines.length > maxLines) lines.length = maxLines;
    if (words.length && lines.length === maxLines) {
      const last = lines[maxLines - 1];
      let cut = last;
      while (cut.length > 1 && ctx.measureText(cut + '…').width > maxW) cut = cut.slice(0, -1);
      if (cut !== last || last.length < text.length) lines[maxLines - 1] = cut + '…';
    }
    return lines;
  }

  function pickAllyTip(w, h) {
    if (!allyHits.length) return null;
    const touch = G.Touch && G.Touch.active;
    const pad = touch ? 8 : 4;
    const { x: mx, y: my } = screenMouse(w, h);
    for (const h0 of allyHits) {
      if (mx >= h0.x - pad && mx <= h0.x + h0.w + pad && my >= h0.y - pad && my <= h0.y + h0.h + pad)
        return h0.tip;
    }
    if (touch) return touchPinnedTip;
    return null;
  }

  function drawAllyTooltip(ctx, w, h, tip) {
    if (!tip || !tip.name) return;
    const panelW = Math.min(240, w - 16);
    const pad = 10;
    const innerW = panelW - pad * 2 - 6;
    ctx.font = F(800, 13);
    const nameW = ctx.measureText(tip.name).width;
    ctx.font = F(700, 10);
    const lvlW = ctx.measureText(tip.lvlLabel).width;
    ctx.font = F(600, 11);
    const descLines = wrapLines(ctx, tip.desc, innerW, 4);
    const catLine = tip.typeName ? tip.cat + ' · ' + tip.typeName : tip.cat;
    const panelH = 12 + 22 + 14 + descLines.length * 14 + 10;
    let anchor = tip.anchor;
    let px = anchor.x + anchor.w + 8;
    if (px + panelW > w - 8) px = w - 8 - panelW;
    px = G.U.clamp(px, 8, w - panelW - 8);
    let py = anchor.y;
    py = G.U.clamp(py, 8, h - panelH - 8);

    roundRect(ctx, px, py, panelW, panelH, 10);
    ctx.fillStyle = 'rgba(8,14,28,0.94)'; ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tip.color || '#9eb0cc';
    ctx.stroke();
    ctx.fillStyle = tip.color || '#9eb0cc';
    ctx.fillRect(px, py + 8, 3, panelH - 16);

    const ix = px + pad + 4;
    const iy = py + 12;
    G.Icons.draw(ctx, tip.icon, ix, iy, 20);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = F(800, 13);
    ctx.fillStyle = '#f4f8ff';
    const nameX = ix + 26;
    const maxNameW = panelW - pad - 26 - lvlW - 8;
    let name = tip.name;
    while (name.length > 1 && ctx.measureText(name + '…').width > maxNameW) name = name.slice(0, -1);
    if (name !== tip.name) name += '…';
    ctx.fillText(name, nameX, iy + 14);
    ctx.font = F(700, 10);
    ctx.fillStyle = '#ffcb3d';
    ctx.textAlign = 'right';
    ctx.fillText(tip.lvlLabel, px + panelW - pad, iy + 14);

    ctx.textAlign = 'left';
    ctx.font = F(700, 10);
    ctx.fillStyle = '#8fa3c4';
    ctx.fillText(catLine, px + pad + 4, iy + 30);

    ctx.font = F(600, 11);
    ctx.fillStyle = '#d7e3f5';
    let dy = iy + 44;
    for (const ln of descLines) {
      ctx.fillText(ln, px + pad + 4, dy);
      dy += 14;
    }
  }

  function ensureTouchTipListener() {
    if (touchListener) return;
    touchListener = true;
    const cv = document.getElementById('game');
    if (!cv) return;
    cv.addEventListener('pointerdown', e => {
      if (!G.Touch || !G.Touch.active || !G.Game) return;
      const st = G.Game.state;
      if (st !== 'playing' && st !== 'capture') return;
      const w = cv.clientWidth, h = cv.clientHeight;
      const r = cv.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (w / r.width);
      const my = (e.clientY - r.top) * (h / r.height);
      const pad = 8;
      let hit = null;
      for (const h0 of allyHits) {
        if (mx >= h0.x - pad && mx <= h0.x + h0.w + pad && my >= h0.y - pad && my <= h0.y + h0.h + pad) {
          hit = h0.tip;
          break;
        }
      }
      touchPinnedTip = hit;
    });
  }

  function clockText(st) {
    if (G.Coop.pvp && !G.Coop.pvpArena) return 'ARENA · ' + G.U.mmss(Math.max(0, G.Coop.AT - st.time));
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

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bar(ctx, x, y, w, h, frac, col, bg = 'rgba(0,0,0,.55)') {
    roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
    if (frac > 0) {
      ctx.save();
      roundRect(ctx, x, y, w, h, h / 2); ctx.clip();
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w * G.U.clamp(frac, 0, 1), h);
      ctx.restore();
    }
  }

  /** Nivel en la barra inferior: p. ej. 2/5 o 12/40 */
  function drawSlotLevel(ctx, label, x, y, S, fillColor) {
    const fs = S > 40 ? 10 : S > 34 ? 9 : 8;
    ctx.font = F(700, fs);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const ty = y + S - 3;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,.88)';
    ctx.fillStyle = fillColor || '#c8d4e8';
    ctx.strokeText(label, x + S / 2, ty);
    ctx.fillText(label, x + S / 2, ty);
  }

  function moveTip(m, catKey) {
    const maxLvl = (m.def && m.def.maxLvl) || m.maxLvl || 5;
    return {
      name: G.T ? G.T(m.name) : m.name,
      desc: G.T ? G.T(m.desc || '') : (m.desc || ''),
      lvlLabel: 'Nv. ' + (m.lvl | 0) + '/' + maxLvl,
      cat: G.T ? G.T(catKey) : catKey,
      typeName: G.T && G.U.TYPE_NAME ? G.T(G.U.TYPE_NAME[m.type] || '') : '',
      color: G.U.TYPE_COLOR[m.type],
      icon: 'move:' + m.id
    };
  }

  function statTip(s, n) {
    const lvl = '×' + (n | 0) + (s.max ? '/' + s.max : '');
    return {
      name: G.T ? G.T(s.title) : s.title,
      desc: G.T ? G.T(s.desc || '') : (s.desc || ''),
      lvlLabel: lvl,
      cat: G.T ? G.T('Mejoras') : 'Mejoras',
      typeName: '',
      color: '#9eb0cc',
      icon: s.icon
    };
  }

  function drawAllyBondDots(ctx, items, x, y, w, size = 12) {
    let cx = x;
    const gap = 6;
    for (const it of items) {
      if (cx + size > x + w) break;
      ctx.beginPath();
      ctx.arc(cx + size / 2, y + size / 2, size / 2, 0, 6.2832);
      ctx.fillStyle = it.color || '#9fb1c9';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.stroke();
      if (it.tip) {
        const tip = Object.assign({}, it.tip, { anchor: { x: cx, y, w: size, h: size } });
        allyHits.push({ x: cx, y, w: size, h: size, tip });
      }
      cx += size + gap;
    }
  }

  function drawAllyIcons(ctx, items, x, y, w, ico = 21) {
    let cx = x;
    const gap = 8;
    for (const it of items) {
      if (cx + ico > x + w) break;
      G.Icons.draw(ctx, it.icon, cx, y, ico);
      if (it.lvl != null && it.lvlDisplay == null) {
        ctx.font = F(800, 12);
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(String(it.lvl), cx + ico - 6, y + ico - 1);
        ctx.fillText(String(it.lvl), cx + ico - 6, y + ico - 1);
      } else if (it.lvlDisplay != null) {
        ctx.font = F(800, 12);
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(String(it.lvlDisplay), cx + ico - 6, y + ico - 1);
        ctx.fillText(String(it.lvlDisplay), cx + ico - 6, y + ico - 1);
      }
      if (it.tip) {
        const tip = Object.assign({}, it.tip, { anchor: { x: cx, y, w: ico, h: ico } });
        allyHits.push({ x: cx, y, w: ico, h: ico, tip });
      }
      cx += ico + gap;
    }
  }

  /** Sprite del aliado a escala para caber en el hueco (Onix, Wailord…). */
  function drawAllyPortrait(ctx, a, x, y, w, h) {
    const m = G.Sprites.animMeta(a.dex, 'Idle') || G.Sprites.animMeta(a.dex, a.anim.cur);
    const k0 = G.Sprites.PX * (a.anim.scale || 1);
    const natW = (m ? m.w : 32) * k0;
    const natH = (m ? m.h : 32) * k0;
    const fit = Math.min((w - 4) / natW, (h - 6) / natH, 1);
    ctx.save();
    roundRect(ctx, x, y, w, h, 8);
    ctx.clip();
    ctx.translate(x + w / 2, y + h - 5);
    ctx.scale(fit, fit);
    G.Sprites.drawShadow(ctx, a.dex, 0, 0, 1);
    a.anim.draw(ctx, 0, 0);
    ctx.restore();
  }

  /** Radio del radar. Pantalla baja: mucho más pequeño (antes ocupaba un tercio del alto). */
  function radarRadius(h) {
    return h < 520 ? Math.min(50, Math.max(38, Math.round(h * 0.12))) : Math.min(86, Math.max(64, Math.round(h * 0.18)));
  }

  function drawAlliesPanel(ctx, w, h) {
    if (!G.RunAllies || !G.RunAllies.allies.length) return;
    const st = G.Game && G.Game.state;
    if (st !== 'playing' && st !== 'capture') return;
    const allies = G.RunAllies.allies;
    const compact = G.Touch && G.Touch.active;
    if (compact) {
      const lowH = h < 520;
      const size = lowH ? 34 : 44, gap = lowH ? 4 : 6;
      let y0 = Math.max(lowH ? 64 : 72, (h - (allies.length * size + (allies.length - 1) * gap)) / 2);
      let x0 = 8 + (G.Touch.safeArea ? Math.min(12, G.Touch.safeArea().left) : 0);
      // Con radar activo, los aliados van a su derecha (antes se pisaban).
      if (lowH && G.Trainer.run && G.Trainer.run.mapRange > 0) { x0 = 16 + radarRadius(h) * 2 + 8; y0 = Math.max(y0, 40); }
      for (const a of allies) {
        roundRect(ctx, x0, y0, size, size, 10);
        ctx.fillStyle = C('allyFill', 'rgba(8,14,32,.78)'); ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = C('allyStroke', 'rgba(125,255,176,.45)'); ctx.stroke();
        drawAllyPortrait(ctx, a, x0 + 2, y0 + 2, size - 4, size - 4);
        y0 += size + gap;
      }
      return;
    }
    const cardW = 204, cardH = 118, gap = 6;
    const totalH = allies.length * cardH + (allies.length - 1) * gap;
    let y0 = Math.max(72, (h - totalH) / 2);
    const x0 = 8 + (G.Touch && G.Touch.active ? Math.min(12, G.Touch.safeArea().left) : 0);

    for (const a of allies) {
      roundRect(ctx, x0, y0, cardW, cardH, 10);
      ctx.fillStyle = C('allyFill', 'rgba(8,14,32,.78)'); ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = C('allyStroke', 'rgba(125,255,176,.45)'); ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = F(800, 11);
      ctx.fillStyle = C('allyName', '#e8fff0');
      const nm = a.mon.name.length > 12 ? a.mon.name.slice(0, 11) + '…' : a.mon.name;
      ctx.fillText(nm, x0 + 8, y0 + 15);
      ctx.font = F(700, 11);
      ctx.fillStyle = C('allyLvl', '#ffcb3d');
      ctx.textAlign = 'right';
      ctx.fillText('Nv. ' + a.level, x0 + cardW - 58, y0 + 15);
      ctx.textAlign = 'left';

      drawAllyPortrait(ctx, a, x0 + 4, y0 + 20, 58, cardH - 26);

      const bx = x0 + 66, bw = cardW - 74;
      bar(ctx, bx, y0 + 22, bw, 6, a.xp / a.xpNext, C('allyXp', '#7dffb0'));

      const allyLbl = () => {
        ctx.font = F(700, 11);
        ctx.fillStyle = C('allyLbl', '#8fa3c4');
        ctx.textAlign = 'left';
      };
      allyLbl();
      ctx.fillText(G.T ? G.T('Ataques') : 'Ataques', bx, y0 + 40);
      drawAllyIcons(ctx, a.dmgMoves.map(m => ({
        icon: 'move:' + m.id, lvl: m.lvl, tip: moveTip(m, 'Ataques')
      })), bx, y0 + 43, bw);

      allyLbl();
      ctx.fillText(G.T ? G.T('Potenciadores') : 'Potenciadores', bx, y0 + 72);
      drawAllyIcons(ctx, a.bufMoves.map(m => ({
        icon: 'move:' + m.id, lvl: m.lvl, tip: moveTip(m, 'Potenciadores')
      })), bx, y0 + 75, bw);

      allyLbl();
      ctx.fillText(G.T ? G.T('Vínculos') : 'Vínculos', bx, y0 + 100);
      const RCOL = ['#9fb1c9', '#5fe08a', '#4fb4ff', '#c47bff', '#ffcb3d'];
      const bonds = (a.allyTraits || []).map(id => {
        const t = G.AllyTraits && G.AllyTraits.parse(id);
        const col = t ? RCOL[Math.min(t.r, 4)] : '#9fb1c9';
        return {
          color: col,
          tip: t ? {
            name: G.AllyTraits.name(t),
            desc: G.AllyTraits.desc(t),
            lvlLabel: G.I18n ? G.I18n.t(G.AllyTraits.traitRarityName(t.r)) : G.AllyTraits.traitRarityName(t.r),
            cat: G.T ? G.T('Vínculos') : 'Vínculos',
            typeName: '',
            color: col,
            icon: 'star'
          } : null
        };
      });
      drawAllyBondDots(ctx, bonds, bx, y0 + 103, bw);

      y0 += cardH + gap;
    }
  }

  function drawStunToasts(ctx, w, h, barRect) {
    if (G.Coop && G.Coop.active) return;
    if (G.Watch && G.Watch.viewing) return;
    const gst = G.Game && G.Game.state;
    if (gst !== 'playing' && gst !== 'capture') return;
    if (!G.RunAllies) return;
    const list = G.RunAllies.stunnedList();
    if (!list.length) return;

    const extra = Math.max(0, list.length - 5);
    const shown = list.slice(0, 5);
    const cardW = 168, cardH = 22, gap = 4, pad = 12;
    const x = w - pad - cardW;
    let yBottom = h - pad;
    if (barRect) {
      const overlapX = barRect.x < x + cardW && barRect.x + barRect.w > x;
      if (overlapX) yBottom = Math.min(yBottom, barRect.y - 8);
    }
    let y = yBottom - cardH;
    const paint = (fn) => {
      roundRect(ctx, x, y, cardW, cardH, 6);
      ctx.fillStyle = 'rgba(8,12,22,.78)'; ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(232,200,106,.42)'; ctx.stroke();
      fn();
      y -= cardH + gap;
    };
    if (extra) {
      paint(() => {
        ctx.font = F(700, 10);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#eaf2ff';
        const label = G.I18n && G.I18n.f ? G.I18n.f('+{x} Pokémon más', extra) : ('+' + extra + ' Pokémon más');
        ctx.fillText(label, x + cardW / 2, y + 15);
      });
    }
    for (let i = shown.length - 1; i >= 0; i--) {
      const row = shown[i];
      paint(() => {
        ctx.font = F(700, 10);
        const time = G.U.mmss(Math.ceil(row.left));
        ctx.textAlign = 'right';
        ctx.fillStyle = '#e8c86a';
        ctx.fillText(time, x + cardW - 8, y + 15);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#eaf2ff';
        const maxW = cardW - 52;
        let nm = row.name || '';
        if (ctx.measureText(nm).width > maxW) {
          while (nm.length > 1 && ctx.measureText(nm + '…').width > maxW) nm = nm.slice(0, -1);
          nm += '…';
        }
        ctx.fillText(nm, x + 8, y + 15);
      });
    }
  }

  function drawStunEdgeArrows(ctx, w, h) {
    if (G.Coop && G.Coop.active) return;
    if (G.Watch && G.Watch.viewing) return;
    const gst = G.Game && G.Game.state;
    if (gst !== 'playing' && gst !== 'capture') return;
    if (!G.Events || !G.Events.edgeArrow || !G.Camera || !G.EnemyMgr) return;
    const cam = G.Camera;
    for (const e of G.EnemyMgr.all()) {
      if (!e.capturable || e.remote || e.captureHidden) continue;
      G.Events.edgeArrow(ctx, w, h, cam, e.x, e.y, '#7dffb0', e.name, F);
    }
  }

  function draw(ctx, w, h, pl, st) {
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    allyHits = [];
    ensureTouchTipListener();
    G.Touch.clearButtons();
    const watching = G.Watch && G.Watch.viewing;
    const touch = G.Touch.active && !watching;
    const useChrome = G.RunChrome && G.RunChrome.visible() && !watching;
    if (useChrome) G.RunChrome.update(pl, st);

    // ---------- barra de experiencia (borde superior) ----------
    if (!useChrome) {
      const xpF = pl.xp / pl.xpNext;
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(0, 0, w, 7);
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, C('xp0', '#4fd1ff')); g.addColorStop(1, C('xp2', '#a98bff'));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w * G.U.clamp(xpF, 0, 1), 7);
    }

    // ---------- vida + nivel ----------
    const low = h < 520;                      // celular deitado: HUD mais junto ao topo
    const px = 16, py = useChrome ? (low ? 2 : 58) : 20;
    if (!useChrome) {
      ctx.font = F(800, 13);
      ctx.fillStyle = '#eaf2ff';
      ctx.textAlign = 'left';
      ctx.fillText(pl.mon.name, px, py + 10);

      ctx.font = F(700, 11);
      ctx.fillStyle = '#ffcb3d';
      ctx.fillText('Nv. ' + pl.level, px, py + 26);

      bar(ctx, px + 48, py + 17, 168, 11, pl.hp / pl.maxHp, '#ff5f6d');
      ctx.font = F(700, 10);
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.textAlign = 'center';
      ctx.fillText(Math.ceil(pl.hp) + ' / ' + Math.round(pl.maxHp), px + 48 + 84, py + 26);
      const evoAt = G.Evo && G.Evo.nextAt(pl.dex);
      if (evoAt) {
        ctx.textAlign = 'left';
        ctx.font = F(700, 10);
        ctx.fillStyle = '#e8c86a';
        ctx.fillText('Evo Nv.' + evoAt, px + 226, py + 26);
      }
    }

    // buffs activos
    const COL = { atk: '#ff6b4d', patk: '#ff8a5c', satk: '#c9a0ff', spd: '#7fe0ff', def: '#b0b8c8', regen: '#5fe08a' };
    const LBL = { atk: 'ATK', patk: 'AT', satk: 'AE', spd: 'VEL', def: 'DEF', regen: 'REG' };
    let bx = px;
    ctx.textAlign = 'left';
    for (const k in pl.buffs) {
      const b = pl.buffs[k];
      if (!b || typeof b.n !== 'number' || b.n <= 0 || !LBL[k]) continue;
      ctx.font = F(800, 9);
      const txt = LBL[k] + ' ×' + b.n;
      const tw = ctx.measureText(txt).width + 12;
      roundRect(ctx, bx, py + 34, tw, 15, 7);
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
      ctx.fillStyle = COL[k];
      ctx.fillText(txt, bx + 6, py + 45);
      bx += tw + 5;
    }
    if (pl.buffs && pl.buffs.typeBoost) {
      for (const t in pl.buffs.typeBoost) {
        const v = pl.buffs.typeBoost[t];
        if (!(v > 0)) continue;
        ctx.font = F(800, 9);
        const nm = (G.U.TYPE_NAME && G.U.TYPE_NAME[t]) || t;
        const txt = nm + ' +' + Math.round(v * 100) + '%';
        const tw = ctx.measureText(txt).width + 12;
        roundRect(ctx, bx, py + 34, tw, 15, 7);
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
        ctx.fillStyle = (G.U.TYPE_COLOR && G.U.TYPE_COLOR[t]) || '#ffe14d';
        ctx.fillText(txt, bx + 6, py + 45);
        bx += tw + 5;
      }
    }

    let boss = null;
    if (!useChrome) {
      // ---------- reloj / bioma / kills ----------
      ctx.textAlign = 'center';
      ctx.font = F(800, 26);
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.fillText(clockText(st), w / 2, 42);
      if (G.Tiers && G.Tiers.ultra && G.Tiers.ultra()) {
        ctx.font = F(800, 11);
        ctx.fillStyle = '#ff5a9a';
        ctx.fillText(G.Tiers.sprint && G.Tiers.sprint() ? 'ULTRA · SPRINT' : 'ULTRA', w / 2, 20);
      } else if (G.Tiers && G.Tiers.hyper && G.Tiers.hyper()) {
        ctx.font = F(800, 11);
        ctx.fillStyle = '#ffd23f';
        ctx.fillText(G.Tiers.sprint && G.Tiers.sprint() ? 'HYPER · SPRINT' : 'HYPER', w / 2, 20);
      } else if (G.Tiers && G.Tiers.sprint && G.Tiers.sprint()) {
        ctx.font = F(800, 11);
        ctx.fillStyle = '#ffd23f';
        ctx.fillText('SPRINT', w / 2, 20);
      }
      ctx.font = F(600, 10);
      ctx.fillStyle = '#8fa3c4';
      const diff = G.Tiers && G.Tiers.name();
      ctx.fillText((diff ? diff.toUpperCase() + '  ·  ' : '') + G.World.biomeName().toUpperCase() + '  ·  ' + pl.kills + ' DERROTADOS  ·  ' + pl.coins + ' MONEDAS', w / 2, 58);

      // ---------- clima (arriba a la derecha) ----------
      const wx = G.Weather.current;
      if (wx) {
        ctx.font = F(800, 11);
        ctx.textAlign = 'left';
        const txt = wx.name.toUpperCase() + ' · ' + Math.ceil(wx.left) + 's';
        const tw = ctx.measureText(txt).width + 40;
        const x0 = w - tw - 16 - (touch ? 56 : 0), y0 = 14;
        roundRect(ctx, x0, y0, tw, 26, 9);
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
        G.Icons.draw(ctx, wx.icon, x0 + 6, y0 + 3, 20);
        ctx.fillStyle = wx.color;
        ctx.fillText(txt, x0 + 32, y0 + 17);
      }

      // ---------- barra del jefe ----------
      const finales = G.EnemyMgr.all().filter(en => en.boss && en.finale && !en.dead);
      const paintBoss = (ent, y) => {
        const bw = Math.min(420, w - 80);
        const bx0 = (w - bw) / 2;
        const col = ent.tao === 'reshiram' ? '#ffb199' : ent.tao === 'zekrom' ? '#9ec4ff'
          : ent.tao === 'white' ? '#f2f4ff' : ent.tao === 'black' ? '#9ec8ff' : ent.gmax ? '#ff4d6d' : C('boss', '#ffcb3d');
        // Delibird Gigamax (Run de Navidad): barra "Dynamax" más alta, sólo visual (misma vida y portones).
        const bh = ent.gmax ? 16 : 12;
        if (ent.gmax) {
          ctx.fillStyle = 'rgba(255,111,168,.45)';
          ctx.fillRect(bx0 - 3, y - 3, bw + 6, bh + 6);
        }
        bar(ctx, bx0, y, bw, bh, ent.hp / ent.maxHp, col);
        const riftBoss = !!(ent.legend || (ent.boss && G.Rift && G.Rift.localIn && !ent.finale));
        const marks = ent.finale
          ? ((ent.gates && ent.gates.length === 1) ? ent.gates : [0.70, 0.35])
          : (riftBoss ? [0.70, 0.35] : []);
        ctx.fillStyle = '#f2e6ff';
        for (const m of marks) ctx.fillRect(bx0 + bw * m - 1, y, 2, bh);
        ctx.font = F(800, 10);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = ent.gmax ? '#2a0612' : '#20160a';
        const nm = G.T ? G.T(ent.name) : ent.name;
        ctx.fillText(String(nm).toUpperCase(), w / 2, y + (ent.gmax ? 12 : 10));
        if (ent.gmax) {
          // Protección de energía Dynamax: resiste Roca, Fuego, Eléctrico y Acero (region-boss.js DEL_RESIST).
          const ic = 12, types = ['rock', 'fire', 'electric', 'steel'];
          ctx.font = F(700, 9);
          ctx.textAlign = 'right';
          const label = G.T ? G.T('Protección Dynamax') : 'Protección Dynamax';
          const x1 = bx0 + bw - types.length * (ic + 2);
          ctx.fillStyle = '#ffd0e0';
          ctx.fillText(label, x1 - 4, y + bh + 13);
          ctx.globalAlpha = 0.85;
          types.forEach((t, i) => G.Icons.draw(ctx, 'type:' + t, x1 + i * (ic + 2), y + bh + 4, ic));
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      };
      // Luta dupla da fenda (Latios e Latias): uma barra para cada um.
      const duo = G.EnemyMgr.all().filter(en => en.boss && en.legend && en.riftBossDex && !en.dead && !en.cineHide && !en.cineXform);
      if (finales.length >= 2) {
        finales.forEach((ent, i) => paintBoss(ent, 70 + i * 16));
        boss = finales[0];
      } else if (duo.length >= 2) {
        duo.forEach((ent, i) => paintBoss(ent, 70 + i * 16));
        boss = duo[0];
      } else {
        boss = G.EnemyMgr.all().find(en => en.boss && !en.dead && !en.cineHide && !en.cineXform);
        if (boss) paintBoss(boss, 70);
      }
    } else {
      boss = G.EnemyMgr.all().find(e => e.boss && !e.dead);
    }

    // ---------- aviso ----------
    // ---------- shinies fuera de pantalla: destello en el borde ----------
    const cam = G.Camera, pulse = 0.6 + Math.sin(performance.now() / 160) * 0.4;
    const eye = (G.Trainer.run && G.Trainer.run.shinyPad) || 0;
    for (const e of G.EnemyMgr.shinies()) {
      const sx = (e.x - cam.left()) * cam.scale, sy = (e.y - cam.top()) * cam.scale;
      if (sx > 0 && sx < w && sy > 0 && sy < h) continue;
      const M = eye ? 42 : 34;
      const ex = G.U.clamp(sx, M, w - M), ey = G.U.clamp(sy, M + 60, h - M - 70);
      const a = Math.atan2(sy - ey, sx - ex);
      const k = eye ? 1.25 : 1;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.translate(ex, ey);
      ctx.fillStyle = '#9ae6ff';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 24 * k, Math.sin(a) * 24 * k);
      ctx.lineTo(Math.cos(a + 2.5) * 12 * k, Math.sin(a + 2.5) * 12 * k);
      ctx.lineTo(Math.cos(a - 2.5) * 12 * k, Math.sin(a - 2.5) * 12 * k);
      ctx.fill();
      ctx.globalAlpha = 1;
      const ic = eye ? 30 : 24;
      G.Icons.draw(ctx, 'shiny', -ic / 2, -ic / 2, ic);
      if (eye) {
        const metres = Math.round(G.U.dist(pl.x, pl.y, e.x, e.y) / 32);
        ctx.font = F(800, 11);
        ctx.textAlign = Math.cos(a) > 0.3 ? 'right' : Math.cos(a) < -0.3 ? 'left' : 'center';
        const lx = -Math.cos(a) * 28, ly = -Math.sin(a) * 24 + 4;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)';
        ctx.strokeText(metres + ' m', lx, ly);
        ctx.fillStyle = '#9ae6ff';
        ctx.fillText(metres + ' m', lx, ly);
      }
      ctx.restore();
    }

    // Radar (perk Mapa del tesoro): terreno, enemigos y baúles.
    const mapR = (G.Trainer.run && G.Trainer.run.mapRange) || 0;
    let radarCy = 0, radarRad = 0;
    if (mapR > 0) {
      const rad = radarRadius(h);
      const cx = px + rad, cy = py + (low ? 54 : 58) + rad;
      radarCy = cy;
      radarRad = rad;
      const blot = (x, y, inset) => {
        let nx = (x - pl.x) / mapR, ny = (y - pl.y) / mapR;
        const d = Math.hypot(nx, ny) || 1;
        const k = d > 1 ? 1 / d : 1;
        return [cx + nx * k * (rad - inset), cy + ny * k * (rad - inset)];
      };
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.clip();
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(refreshRadarMap(pl, mapR), cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.imageSmoothingEnabled = prevSmooth;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = C('radarSoft', 'rgba(255,210,63,.18)');
      ctx.lineWidth = 1;
      ctx.stroke();
      for (const c of G.World.chestsNear(pl.x, pl.y, mapR)) {
        const [ix, iy] = blot(c.x, c.y, 12);
        G.Icons.draw(ctx, 'chest', ix - 6, iy - 6, 12);
      }
      for (const c of G.World.specialsNear(pl.x, pl.y, mapR)) {
        if (c.type !== 'bigchest') continue;
        const [ix, iy] = blot(c.x, c.y, 12);
        G.Icons.draw(ctx, 'chest', ix - 6, iy - 6, 12);
      }
      ctx.fillStyle = '#ff3b3b';
      for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, mapR)) {
        if (e.capturable) continue;
        const [ix, iy] = blot(e.x, e.y, 8);
        ctx.beginPath();
        ctx.arc(ix, iy, e.boss ? 4 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      const aim = pl.aim || 0;
      ctx.strokeStyle = '#eaf2ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(aim) * 10, cy + Math.sin(aim) * 10);
      ctx.stroke();
      ctx.fillStyle = '#eaf2ff';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = C('radar', 'rgba(255,210,63,.55)');
      ctx.stroke();
    }

    // Poder de altar activo.
    if (pl.power) {
      const pw = pl.power, txt = pw.def.name.toUpperCase() + ' ' + Math.ceil(pw.t) + 's';
      ctx.font = F(800, 9);
      ctx.textAlign = 'left';
      const tw = ctx.measureText(txt).width + 12;
      roundRect(ctx, bx, py + 34, tw, 15, 7);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fill();
      ctx.fillStyle = pw.def.color;
      ctx.fillText(txt, bx + 6, py + 45);
      bx += tw + 5;
    }

    const coopTop = mapR > 0 ? radarCy + radarRad + 10 : py + (bx > px ? 56 : 40);
    if (G.Coop.active) drawCoop(ctx, w, h, pl, px, coopTop);

    // Grieta: flecha grande que late en el borde si no se ve, y si se ve, una
    // flecha que bota encima; en la arena, cuenta atrás.
    const rift = G.Rift.rift;
    if (rift) {
      const sx = (rift.x - cam.left()) * cam.scale, sy = (rift.y - 40 - cam.top()) * cam.scale;
      const now = performance.now() / 1000, beat = 0.5 + Math.sin(now * 7) * 0.5;
      const label = 'GRIETA · ' + Math.round(G.U.dist(pl.x, pl.y, rift.x, rift.y) / 32) + ' m · ' + Math.ceil(rift.ttl) + ' s';
      const off = sx < 0 || sx > w || sy < 0 || sy > h;
      ctx.save();
      if (off) {
        const M = 52, ex = G.U.clamp(sx, M, w - M), ey = G.U.clamp(sy, M + 70, h - M - 80);
        const a = Math.atan2(sy - ey, sx - ex), ca = Math.cos(a), sa = Math.sin(a);
        ctx.translate(ex, ey);
        // Halo que late.
        ctx.globalAlpha = 0.18 + beat * 0.22;
        ctx.fillStyle = '#b48aff';
        ctx.beginPath(); ctx.arc(0, 0, 30 + beat * 8, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
        const tri = (k) => {
          ctx.beginPath();
          ctx.moveTo(ca * 40 * k, sa * 40 * k);
          ctx.lineTo(Math.cos(a + 2.45) * 20 * k, Math.sin(a + 2.45) * 20 * k);
          ctx.lineTo(Math.cos(a - 2.45) * 20 * k, Math.sin(a - 2.45) * 20 * k);
          ctx.closePath();
        };
        tri(1.12); ctx.fillStyle = '#1a0b33'; ctx.fill();
        tri(1); ctx.fillStyle = beat > 0.5 ? '#e2d0ff' : '#a06bff'; ctx.fill();
        ctx.font = F(800, 12);
        ctx.textAlign = ca > 0.3 ? 'right' : ca < -0.3 ? 'left' : 'center';
        const lx = -ca * 34, ly = -sa * 30 + 4;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.strokeText(label, lx, ly);
        ctx.fillStyle = '#e2d0ff';
        ctx.fillText(label, lx, ly);
      } else {
        // Encima de la grieta: flecha hacia abajo que bota.
        const by = sy - 46 - Math.abs(Math.sin(now * 4)) * 10;
        ctx.translate(sx, by);
        ctx.beginPath(); ctx.moveTo(-15, -12); ctx.lineTo(15, -12); ctx.lineTo(0, 8); ctx.closePath();
        ctx.lineWidth = 4; ctx.strokeStyle = '#1a0b33'; ctx.stroke();
        ctx.fillStyle = beat > 0.5 ? '#e2d0ff' : '#a06bff'; ctx.fill();
        ctx.font = F(800, 11); ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)';
        const l2 = 'GRIETA · ' + Math.ceil(rift.ttl) + ' s';
        ctx.strokeText(l2, 0, -18); ctx.fillStyle = '#e2d0ff'; ctx.fillText(l2, 0, -18);
      }
      ctx.restore();
    }
    if (G.Coop.pvpArena) {
      ctx.textAlign = 'center';
      ctx.font = F(800, 12);
      ctx.fillStyle = '#ff8a6a';
      ctx.fillText('ARENA PVP · último en pie', w / 2, boss ? 98 : 76);
    } else if (G.Rift.localIn) {
      ctx.textAlign = 'center';
      ctx.font = F(800, 12);
      ctx.fillStyle = '#d9c2ff';
      ctx.fillText('GRIETA · ' + G.U.mmss(G.Rift.timeLeft), w / 2, boss ? 98 : 76);
    }

    // Eventos: cuenta atrás, flecha al Pokémon perdido / a la marca y a los duendes.
    G.Events.drawHud(ctx, w, h, pl, F);
    if (G.Elite && !(G.Coop && G.Coop.active && !G.Coop.isHost)) G.Elite.drawHud(ctx, w, h, F);

    // Aviso propio al abrirse una grieta (no lo tapan los otros avisos).
    if (rift && rift.t < 4.5) {
      const a = Math.min(1, rift.t * 4, (4.5 - rift.t) * 2), pop = 1 + Math.max(0, 0.25 - rift.t) * 1.6;
      const y0 = h * 0.2;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(w / 2, y0); ctx.scale(pop, pop);
      ctx.font = F(800, 20);
      const t1 = '¡SE HA ABIERTO UNA GRIETA!', t2 = 'Sigue la flecha morada: dentro te espera un legendario';
      const bw = Math.min(w - 24, Math.max(ctx.measureText(t1).width, (ctx.font = F(700, 11), ctx.measureText(t2).width)) + 36);
      roundRect(ctx, -bw / 2, -26, bw, 52, 10);
      ctx.fillStyle = 'rgba(26,11,51,.88)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#b48aff'; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = F(800, 20); ctx.fillStyle = '#e2d0ff'; ctx.fillText(t1, 0, -2);
      ctx.font = F(700, 11); ctx.fillStyle = '#c9b0ff'; ctx.fillText(t2, 0, 16);
      ctx.restore();
    }

    const ban = G.Spawner.banner();
    if (ban) {
      const a = Math.min(1, ban.t * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      // Siempre centrado (antes heredaba la alineación de lo último dibujado, p.
      // ej. la flecha de un duende del tesoro, y salía descolocado).
      ctx.textAlign = 'center';
      ctx.font = F(800, 22);
      ctx.fillStyle = '#ffcb3d';
      ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 4;
      ctx.strokeText(ban.text, w / 2, h * 0.3);
      ctx.fillText(ban.text, w / 2, h * 0.3);
      ctx.restore();
    }

    drawAlliesPanel(ctx, w, h);

    const allyTip = !(G.Touch && G.Touch.active) ? pickAllyTip(w, h) : null;
    if (allyTip) drawAllyTooltip(ctx, w, h, allyTip);
    if (G.Rift && G.Rift.drawCapture) G.Rift.drawCapture(ctx, w, h);

    if (watching) { ctx.restore(); return; }

    // ---------- barra agrupada: objeto, ataques, potenciadores, mejoras ----------
    const lay = barLayout(pl, w);
    let bx0 = (w - lay.width) / 2;
    let by0 = h - lay.height - 18 - (touch ? Math.min(28, G.Touch.safeArea().bottom) : 0);
    const pb = touch && G.Touch.spot('bar');
    if (pb) {
      bx0 = G.U.clamp(pb[0] * w - lay.width / 2, 6, Math.max(6, w - lay.width - 6));
      by0 = G.U.clamp(pb[1] * h - lay.height / 2, 24, h - lay.height - 6);
    }
    drawBar(ctx, pl, lay, bx0, by0);
    if (G.ActivesUI) G.ActivesUI.draw(ctx, w, h, pl, { x: bx0, y: by0, w: lay.width, h: lay.height }, touch, low);
    drawStunToasts(ctx, w, h, { x: bx0, y: by0, w: lay.width, h: lay.height });
    drawStunEdgeArrows(ctx, w, h);

    // ---------- botón de pausa (táctil) ----------
    if (touch) {
      const sa = G.Touch.safeArea();
      const pp = G.Touch.spot('pause');
      const bs = low ? 36 : 40;
      // Tela baja: abajo a la derecha, en la misma línea que la barra de ataques.
      const bx = pp ? G.U.clamp(pp[0] * w - 20, 4, w - 44) : (low ? w - bs - 10 - Math.min(20, sa.right) : w - 52 - Math.min(44, sa.right));
      const by = pp ? G.U.clamp(pp[1] * h - 20, 10, h - 44) : (low ? by0 + lay.height - bs : 12 + Math.min(20, sa.top));
      roundRect(ctx, bx, by, bs, bs, 10);
      ctx.fillStyle = C('pauseFill', 'rgba(10,16,28,.7)'); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = C('pauseStroke', 'rgba(244,248,255,.8)'); ctx.stroke();
      ctx.fillStyle = C('pauseMark', '#f4f8ff');
      const pk = bs / 40;
      ctx.fillRect(bx + 13 * pk, by + 11 * pk, 5 * pk, 18 * pk); ctx.fillRect(bx + 22 * pk, by + 11 * pk, 5 * pk, 18 * pk);
      G.Touch.addButton(bx, by, bs, bs, () => G.Game.togglePause(), 8);
      if (pl.allMoves && pl.allMoves().some(m => m.kind === 'dash')) {
        const lx = low ? bx : G.U.clamp(bx - 8 - bs, 4, w - 44);
        const ly = low ? by - bs - 6 : by;
        roundRect(ctx, lx, ly, bs, bs, 10);
        ctx.fillStyle = pl.dashLock ? 'rgba(24,20,12,.82)' : C('pauseFill', 'rgba(10,16,28,.7)'); ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = pl.dashLock ? 'rgba(232,200,106,.85)' : C('pauseStroke', 'rgba(244,248,255,.8)'); ctx.stroke();
        G.Icons.draw(ctx, 'lock', lx + 8, ly + 8, bs - 16);
        G.Touch.addButton(lx, ly, bs, bs, () => G.Game.toggleDashLock && G.Game.toggleDashLock(), 8);
      }
    }
    if (G.RunAllies && st && G.Game.state === 'playing') G.RunAllies.registerTouchButtons(w, h);

    // pista de controles (encima de la barra, no encima de los huecos)
    if (st.time < 14) {
      ctx.font = F(600, 10);
      ctx.textAlign = 'center';
      ctx.fillStyle = C('hint', 'rgba(180,200,230,.55)');
      const hint = touch ? 'Arrastra el dedo para moverte'
                         : 'WASD moverse  ·  F mira  ·  T embestidas  ·  Esc pausa';
      ctx.fillText(G.T ? G.T(hint) : hint, w / 2, by0 - 6);
    }

    ctx.restore();
  }

  // ---------------- cooperativo ----------------

  /**
   * - Vida de cada compañero debajo de la tuya.
   * - Flecha en el borde de la pantalla hacia los que no se ven, con su nombre
   *   y a cuántos metros están (roja y parpadeando si está caído).
   * - Si has caído tú: aviso y barra de "te están levantando".
   */
  function drawCoop(ctx, w, h, pl, px, top) {
    const cam = G.Camera;
    const t = performance.now() / 1000;
    let y = top;
    ctx.textAlign = 'left';
    for (const m of G.Coop.mates) {
      if (!m.connected) continue;
      const o = m.pl;
      ctx.font = F(800, 10);
      ctx.fillStyle = m.color;
      ctx.fillText(m.name, px, y + 9);
      const lx = px + 78;
      bar(ctx, lx, y + 1, 110, 8, o.dead ? 0 : o.hp / o.maxHp, o.dead ? '#ff5f6d' : '#5fe08a');
      if (o.dead) {
        ctx.font = F(800, 9);
        ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff8a96' : '#ffd0d5';
        ctx.fillText(G.Coop.pvp ? 'ELIMINADO' : 'CAÍDO', lx + 116, y + 9);
      }
      y += 15;
    }

    // Flechas hacia los compañeros fuera de la vista.
    for (const m of G.Coop.mates) {
      if (!m.connected) continue;
      const o = m.pl;
      const sx = (o.x - cam.left()) * cam.scale, sy = (o.y - o.bodyH * 0.5 - cam.top()) * cam.scale;
      if (sx > 0 && sx < w && sy > 0 && sy < h) continue;
      const M = 42;
      const ex = G.U.clamp(sx, M, w - M), ey = G.U.clamp(sy, M + 70, h - M - 80);
      const a = Math.atan2(sy - ey, sx - ex);
      const metres = Math.round(G.U.dist(pl.x, pl.y, o.x, o.y) / 32);
      const col = o.dead ? (Math.sin(t * 8) > 0 ? '#ff5f6d' : '#ffd0d5') : m.color;
      ctx.save();
      ctx.translate(ex, ey);
      // Flecha
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, 6.2832); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
      ctx.lineTo(Math.cos(a + 2.4) * 14, Math.sin(a + 2.4) * 14);
      ctx.lineTo(Math.cos(a - 2.4) * 14, Math.sin(a - 2.4) * 14);
      ctx.closePath(); ctx.fill();
      // Inicial del compañero dentro del círculo
      ctx.font = F(800, 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(m.name.charAt(0).toUpperCase(), 0, 5);
      // Nombre y distancia: al lado contrario de la flecha, para que no se salga
      const lx = -Math.cos(a) * 30, ly = -Math.sin(a) * 26 + 4;
      ctx.font = F(800, 12);
      const label = (o.dead ? (G.Coop.pvp ? m.name + ' eliminado ' : '¡' + m.name + ' necesita ayuda! ') : m.name + ' ') + '· ' + metres + ' m';
      ctx.textAlign = Math.cos(a) > 0.3 ? 'right' : Math.cos(a) < -0.3 ? 'left' : 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)';
      ctx.strokeText(label, lx, ly);
      ctx.fillStyle = col;
      ctx.fillText(label, lx, ly);
      ctx.restore();
    }

    // Tú, caído.
    if (pl.dead) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = F(800, 20);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)';
      const msg = G.Coop.pvp ? 'Has sido eliminado'
        : G.Coop.players().every(p => p.dead) ? 'Habéis caído todos…' : 'Has caído: un compañero puede levantarte';
      ctx.strokeText(msg, w / 2, h * 0.62);
      ctx.fillStyle = '#ffb0b8';
      ctx.fillText(msg, w / 2, h * 0.62);
      const f = (pl.reviveT || 0) / G.Player.REVIVE_TIME;
      if (f > 0 && !G.Coop.pvp) bar(ctx, w / 2 - 110, h * 0.62 + 12, 220, 10, f, '#5fe08a');
      if (!G.Coop.pvp) {
        const w0 = G.Game.watching;
        if (w0 || G.Coop.puppets().some(p => !p.dead)) {
          const m = w0 && G.Coop.mates.find(x => x.pl === w0);
          const label = (m ? (G.I18n && G.I18n.f ? G.I18n.f('Viendo a {x}', m.name) : 'Viendo a ' + m.name) + ' · ' + (G.T ? G.T('cambiar') : 'cambiar')
            : (G.T ? G.T('Ver a un compañero') : 'Ver a un compañero')) + (G.Touch && G.Touch.active ? '' : '  (E)');
          ctx.font = F(800, 13);
          const bw = ctx.measureText(label).width + 28, bh = 28, bx = w / 2 - bw / 2, by = h * 0.62 + 32;
          roundRect(ctx, bx, by, bw, bh, 8);
          ctx.fillStyle = 'rgba(10,16,28,.75)'; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = m ? m.color : 'rgba(244,248,255,.8)'; ctx.stroke();
          ctx.fillStyle = '#f4f8ff';
          if (G.I18n && G.I18n.rawCanvas) G.I18n.rawCanvas(ctx, 'fillText', label, w / 2, by + 19);
          else { ctx.textAlign = 'center'; ctx.fillText(label, w / 2, by + 19); }
          if (G.Touch && G.Touch.addButton) G.Touch.addButton(bx, by, bw, bh, () => G.Game.cycleWatch(1), 8);
        }
      }
      ctx.restore();
    }
  }

  function pad(list, n) {
    const a = (list || []).slice(0, n);
    while (a.length < n) a.push(null);
    return a;
  }

  function statItems(pl) {
    const out = [];
    const bag = (pl && pl.statLoad) || {};
    const stats = G.LevelUp && G.LevelUp.STATS;
    for (const id of Object.keys(bag)) {
      const s = stats && stats.find(x => x.id === id);
      if (s) out.push({ id, s, n: bag[id] });
    }
    return out;
  }

  /** Medidas de la barra inferior (slots vacíos incluidos). Sin jugador: 2/2/3. */
  function barLayout(pl, w) {
    const maxDmg = (pl && pl.maxDmg) || 2;
    const maxBuf = (pl && pl.maxBuf) || 2;
    const maxStat = (pl && pl.maxStat) || 3;
    const groups = [
      { id: 'dmg', title: 'Ataques', items: pad(pl && pl.dmgMoves, maxDmg) },
      { id: 'buf', title: 'Potenciadores', items: pad(pl && pl.bufMoves, maxBuf) },
      { id: 'stat', title: 'Mejoras', items: pad(statItems(pl), maxStat) }
    ];
    const nSlots = groups.reduce((s, g) => s + g.items.length, 0);
    const nGroups = groups.length;
    const padX = 5, padTop = 14, padBot = 4, innerGap0 = 4, groupGap = 10;
    const widthOf = S => nGroups * padX * 2 + nSlots * S + (nSlots - nGroups) * innerGap0 + (nGroups - 1) * groupGap;
    let S = nSlots > 12 ? 36 : nSlots > 8 ? 42 : 48;
    const maxW = Math.max(160, (w || 800) - 16);
    while (S > 28 && widthOf(S) > maxW) S -= 2;
    return { groups, S, innerGap: innerGap0, groupGap, padX, padTop, padBot, width: widthOf(S), height: padTop + S + padBot };
  }

  function drawSlot(ctx, pl, kind, it, x, y, S) {
    const empty = it == null;
    const r = Math.max(6, S * 0.22);
    roundRect(ctx, x, y, S, S, r);
    if (kind === 'item' && it) ctx.fillStyle = C('itemFill', 'rgba(40,30,10,.9)');
    else ctx.fillStyle = empty ? C('slotEmpty', 'rgba(10,16,28,.4)') : C('slotFill', 'rgba(10,16,28,.8)');
    ctx.fill();
    ctx.lineWidth = (!empty && ((kind === 'item') || (kind !== 'stat' && it.evolved))) ? 2 : 1.2;
    ctx.strokeStyle = kind === 'item' && it ? C('itemStroke', '#ffd23f')
      : (!empty && kind !== 'stat' && it.evolved) ? '#ffd23f'
      : empty ? C('slotEmptyStroke', 'rgba(140,170,210,.12)') : C('slotStroke', 'rgba(140,170,210,.22)');
    ctx.stroke();
    if (empty) return;

    const ico = S > 40 ? 32 : S > 32 ? 24 : 18;
    if (kind === 'item') {
      G.Icons.draw(ctx, it, x + (S - ico) / 2, y + (S - ico) / 2, ico);
      return;
    }
    if (kind === 'stat') {
      G.Icons.draw(ctx, it.s.icon, x + (S - ico) / 2, y + (S - ico) / 2 - 3, ico);
      const n = Math.max(1, it.n | 0);
      const cap = it.s.max;
      const label = cap != null ? `${n}/${cap}` : String(n);
      drawSlotLevel(ctx, label, x, y, S, '#8fa3c4');
      return;
    }

    const m = it;
    const locked = ((kind === 'dmg' || kind === 'buf') && m.kind === 'dash' && pl.dashLock)
      || (m.kind === 'sweep' && pl && G.Combat && G.Combat.sweepLeft && G.Combat.sweepLeft(pl, m) > 0
          && m.t <= 0);
    const col = G.U.TYPE_COLOR[m.type];
    const cdMul = G.Mastery ? G.Mastery.moveCdMul(pl, m) : pl.cdMul;
    let cdFrac = m.kind === 'orbit' ? 0 : G.U.clamp(m.t / (m.cd * cdMul), 0, 1);
    if (m.kind === 'sweep' && pl && G.Combat && G.Combat.sweepLeft) {
      cdFrac = Math.max(cdFrac, G.Combat.sweepLeft(pl, m));
    }
    if (cdFrac > 0) {
      ctx.save();
      roundRect(ctx, x, y, S, S, r); ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(x, y, S, S * cdFrac);
      ctx.restore();
    }
    if (locked) ctx.globalAlpha = 0.45;
    G.Icons.draw(ctx, 'move:' + m.id, x + (S - ico) / 2, y + (S - ico) / 2 - 3, ico);
    ctx.globalAlpha = 1;
    const maxLvl = (m.def && m.def.maxLvl) || m.maxLvl || 5;
    drawSlotLevel(ctx, `${m.lvl | 0}/${maxLvl}`, x, y, S, col);
    const fl = 1 - (performance.now() - (m.castAt || 0)) / 180;
    if (fl > 0) {
      ctx.save();
      roundRect(ctx, x, y, S, S, r); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,' + (fl * 0.45).toFixed(2) + ')';
      ctx.fillRect(x, y, S, S);
      ctx.restore();
    }
    if (locked) {
      ctx.save();
      roundRect(ctx, x, y, S, S, r); ctx.clip();
      ctx.fillStyle = 'rgba(12,16,28,.62)';
      ctx.fillRect(x, y, S, S);
      ctx.restore();
      G.Icons.draw(ctx, 'lock', x + S - 14, y + 2, 12);
    }
  }

  function drawBar(ctx, pl, lay, x0, y0) {
    let x = x0;
    const { S, innerGap, groupGap, padX, padTop, height } = lay;
    ctx.textBaseline = 'alphabetic';
    for (const g of lay.groups) {
      const n = g.items.length;
      const gw = padX * 2 + n * S + Math.max(0, n - 1) * innerGap;
      roundRect(ctx, x, y0, gw, height, 10);
      ctx.fillStyle = C('dockFill', 'rgba(8,12,22,.55)'); ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = C('dockStroke', 'rgba(140,170,210,.16)'); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = C('dockTitle', 'rgba(180,200,230,.78)');
      let fs = 9;
      ctx.font = F(700, fs);
      while (fs > 7 && ctx.measureText(g.title).width > gw - 6) { fs--; ctx.font = F(700, fs); }
      ctx.fillText(g.title, x + gw / 2, y0 + 11);
      for (let i = 0; i < n; i++) {
        drawSlot(ctx, pl, g.id, g.items[i], x + padX + i * (S + innerGap), y0 + padTop, S);
      }
      x += gw + groupGap;
    }
  }

  function barSize(pl, w) {
    const lay = barLayout(pl, w);
    return { width: lay.width, height: lay.height };
  }

  return { draw, roundRect, bar, barSize };
})();
