/* ============ dmg-meter.js — daño de la run por fuente ============
 * Los ataques siguen en m.dealt (combat.js). Aquí sólo entran los efectos
 * que no pasan por un movimiento: quemadura, veneno, contacto e infestación.
 * El card lee las dos cosas y no vuelve a sumar el golpe.
 */
G.DmgMeter = (() => {
  const FX = { burn: 1, poison: 1, contact: 1, infest: 1, leech: 1, shatter: 1 };
  let lastAt = 0, lastSig = null;

  function note(pl, key, amount) {
    if (!pl || !G.Game || pl !== G.Game.player || !(amount > 0) || !FX[key]) return;
    if (!pl.fxDmg) pl.fxDmg = { burn: 0, poison: 0, contact: 0, infest: 0, leech: 0, shatter: 0 };
    pl.fxDmg[key] = (pl.fxDmg[key] || 0) + amount;
  }

  function rows(pl) {
    const list = [];
    for (const m of (pl && pl.dmgMoves) || []) {
      const dmg = m.dealt || 0;
      if (dmg <= 0) continue;
      list.push({
        name: G.T(m.name),
        dmg,
        color: (G.U.TYPE_COLOR && G.U.TYPE_COLOR[m.type]) || '#eaf2ff'
      });
    }
    const fx = (pl && pl.fxDmg) || {};
    if (fx.burn > 0) list.push({ name: G.T('Quemadura'), dmg: fx.burn, color: '#ff9a4d' });
    if (fx.poison > 0) list.push({ name: G.T('Daño de veneno'), dmg: fx.poison, color: '#d47cf0' });
    if (fx.contact > 0) list.push({ name: G.T('Contacto'), dmg: fx.contact, color: '#9aa6b5' });
    if (fx.infest > 0) list.push({ name: G.T('Infestación'), dmg: fx.infest, color: '#cbe86c' });
    if (fx.leech > 0) list.push({ name: G.T('Absorción'), dmg: fx.leech, color: '#7dffb0' });
    if (fx.shatter > 0) list.push({ name: G.T('Astillas'), dmg: fx.shatter, color: '#c8b48a' });
    list.sort((a, b) => b.dmg - a.dmg);
    let total = 0;
    for (const r of list) total += r.dmg;
    return { total, list };
  }

  function compact(n) {
    n = Math.max(0, n || 0);
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 10000) return (n / 1000).toFixed(1) + 'k';
    return String(Math.round(n));
  }

  function pctText(dmg, total) {
    const p = total <= 0 ? 0 : dmg / total * 100;
    return (p >= 10 ? String(Math.round(p)) : p.toFixed(1)) + '%';
  }

  function els() {
    return {
      title: document.getElementById('run-dmg-title'),
      total: document.getElementById('run-dmg-total'),
      list: document.getElementById('run-dmg-list')
    };
  }

  function hide() {
    const { list } = els();
    if (list) list.textContent = '';
    lastSig = null;
  }

  function paint(pl) {
    if (G.Watch && G.Watch.viewing) { hide(); return; }
    const now = performance.now();
    if (now - lastAt < 200) return;
    lastAt = now;
    const { title, total, list } = els();
    if (!title || !total || !list) return;
    const heading = G.T('Daño de la partida');
    if (title.textContent !== heading) title.textContent = heading;
    const data = rows(pl);
    if (!data.list.length) {
      const empty = G.T('Sin daño todavía');
      const sig = '\0' + empty;
      if (lastSig !== sig) {
        list.textContent = '';
        const li = document.createElement('li');
        li.className = 'run-dmg-empty';
        li.textContent = empty;
        list.appendChild(li);
        total.textContent = '0';
        lastSig = sig;
      }
      return;
    }
    const sig = data.list.map(r => r.name + ':' + Math.round(r.dmg)).join('|');
    if (sig === lastSig) return;
    lastSig = sig;
    list.textContent = '';
    total.textContent = compact(data.total);
    for (const r of data.list) {
      const li = document.createElement('li');
      const pip = document.createElement('i');
      pip.className = 'run-dmg-pip';
      pip.style.background = r.color;
      const name = document.createElement('span');
      name.className = 'run-dmg-name';
      const label = document.createElement('span');
      label.className = 'run-dmg-label';
      label.textContent = r.name;
      const bar = document.createElement('span');
      bar.className = 'run-dmg-bar';
      const fill = document.createElement('b');
      const p = data.total <= 0 ? 0 : r.dmg / data.total * 100;
      fill.style.width = p + '%';
      fill.style.background = r.color;
      bar.appendChild(fill);
      name.appendChild(label);
      name.appendChild(bar);
      const n = document.createElement('span');
      n.className = 'run-dmg-n';
      n.textContent = compact(r.dmg);
      const pct = document.createElement('span');
      pct.className = 'run-dmg-pct';
      pct.textContent = pctText(r.dmg, data.total);
      li.appendChild(pip);
      li.appendChild(name);
      li.appendChild(n);
      li.appendChild(pct);
      list.appendChild(li);
    }
  }

  return { note, rows, paint, hide };
})();
