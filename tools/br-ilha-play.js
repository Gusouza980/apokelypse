/* Teste jogável da Ilha Partida. O terreno vem do script anterior, o mesmo da prévia. */
const ANIM = {"1":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":3,"r":8,"d":[40,6,6],"ax":15.5,"ay":23.5},"Walk":{"w":40,"h":40,"n":6,"r":8,"d":[4,4,4,4,4,4],"ax":19.5,"ay":23.5}},"4":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":4,"r":8,"d":[12,8,8,8],"ax":15.5,"ay":23.5},"Walk":{"w":32,"h":32,"n":4,"r":8,"d":[6,8,6,8],"ax":15.5,"ay":19.5}},"6":{"s":2,"hv":0,"Idle":{"w":40,"h":48,"n":4,"r":8,"d":[15,15,15,15],"ax":19.5,"ay":27.5},"Walk":{"w":40,"h":48,"n":4,"r":8,"d":[8,10,8,10],"ax":19.5,"ay":27.5}},"7":{"s":1,"hv":0,"Idle":{"w":32,"h":32,"n":8,"r":8,"d":[30,2,2,4,4,4,2,2],"ax":15.5,"ay":19.5},"Walk":{"w":32,"h":32,"n":4,"r":8,"d":[12,8,12,8],"ax":15.5,"ay":19.5}},"15":{"s":1,"hv":1,"Idle":{"w":32,"h":48,"n":4,"r":8,"d":[4,4,4,4],"ax":15.5,"ay":27.5},"Walk":{"w":32,"h":48,"n":4,"r":8,"d":[4,4,4,4],"ax":15.5,"ay":27.5}},"25":{"s":1,"hv":0,"Idle":{"w":40,"h":56,"n":6,"r":8,"d":[40,2,3,3,3,2],"ax":19.5,"ay":31.5},"Walk":{"w":32,"h":40,"n":4,"r":8,"d":[8,10,8,10],"ax":15.5,"ay":23.5}},"55":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":4,"r":8,"d":[40,20,40,20],"ax":15.5,"ay":23.5},"Walk":{"w":32,"h":40,"n":4,"r":8,"d":[8,12,8,12],"ax":15.5,"ay":23.5}},"75":{"s":1,"hv":0,"Idle":{"w":40,"h":48,"n":14,"r":8,"d":[60,10,2,2,2,2,2,2,2,2,2,2,2,10],"ax":19.5,"ay":27.5},"Walk":{"w":32,"h":48,"n":4,"r":8,"d":[6,10,6,10],"ax":15.5,"ay":27.5}},"93":{"s":2,"hv":1,"Idle":{"w":32,"h":56,"n":4,"r":8,"d":[14,8,14,8],"ax":15.5,"ay":31.5},"Walk":{"w":32,"h":56,"n":10,"r":8,"d":[6,6,6,10,6,6,6,6,10,6],"ax":15.5,"ay":31.5}},"94":{"s":2,"hv":0,"Idle":{"w":32,"h":40,"n":8,"r":8,"d":[40,4,3,3,3,3,3,4],"ax":15.5,"ay":23.5},"Walk":{"w":32,"h":40,"n":4,"r":8,"d":[8,10,8,10],"ax":15.5,"ay":23.5}},"95":{"s":2,"hv":0,"Idle":{"w":96,"h":104,"n":4,"r":8,"d":[16,16,16,16],"ax":47.5,"ay":55.5},"Walk":{"w":88,"h":112,"n":4,"r":8,"d":[10,14,10,14],"ax":43.5,"ay":59.5}},"130":{"s":2,"hv":1,"Idle":{"w":72,"h":128,"n":4,"r":8,"d":[18,8,18,8],"ax":35.5,"ay":67.5},"Walk":{"w":88,"h":128,"n":4,"r":8,"d":[10,14,10,14],"ax":43.5,"ay":67.5}},"133":{"s":1,"hv":0,"Idle":{"w":24,"h":32,"n":2,"r":8,"d":[16,16],"ax":11.5,"ay":19.5},"Walk":{"w":40,"h":48,"n":7,"r":8,"d":[4,4,4,4,6,2,2],"ax":19.5,"ay":27.5}},"143":{"s":2,"hv":0,"Idle":{"w":32,"h":64,"n":6,"r":8,"d":[40,1,3,4,3,1],"ax":15.5,"ay":35.5},"Walk":{"w":32,"h":48,"n":4,"r":8,"d":[8,10,8,10],"ax":15.5,"ay":27.5}},"198":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":3,"r":8,"d":[46,4,2],"ax":15.5,"ay":23.5},"Walk":{"w":32,"h":48,"n":6,"r":8,"d":[4,4,8,4,4,8],"ax":15.5,"ay":27.5}},"218":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":4,"r":8,"d":[10,6,34,6],"ax":15.5,"ay":23.5},"Walk":{"w":32,"h":40,"n":4,"r":8,"d":[14,8,16,8],"ax":15.5,"ay":23.5}},"248":{"s":1,"hv":0,"Idle":{"w":40,"h":48,"n":4,"r":8,"d":[14,24,14,24],"ax":19.5,"ay":27.5},"Walk":{"w":40,"h":48,"n":4,"r":8,"d":[10,16,10,16],"ax":19.5,"ay":27.5}},"322":{"s":1,"hv":0,"Idle":{"w":40,"h":40,"n":4,"r":8,"d":[40,8,12,8],"ax":19.5,"ay":23.5},"Walk":{"w":32,"h":32,"n":4,"r":8,"d":[8,10,8,10],"ax":15.5,"ay":19.5}},"354":{"s":1,"hv":1,"Idle":{"w":24,"h":56,"n":9,"r":8,"d":[40,1,2,4,4,4,4,2,1],"ax":11.5,"ay":31.5},"Walk":{"w":24,"h":40,"n":4,"r":8,"d":[8,10,8,10],"ax":11.5,"ay":23.5}},"397":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":4,"r":8,"d":[12,10,12,10],"ax":15.5,"ay":23.5},"Walk":{"w":24,"h":40,"n":4,"r":8,"d":[8,10,8,10],"ax":11.5,"ay":23.5}},"399":{"s":1,"hv":0,"Idle":{"w":32,"h":32,"n":4,"r":8,"d":[20,14,20,14],"ax":15.5,"ay":19.5},"Walk":{"w":32,"h":32,"n":4,"r":8,"d":[8,10,8,10],"ax":15.5,"ay":19.5}},"403":{"s":1,"hv":0,"Idle":{"w":40,"h":48,"n":7,"r":8,"d":[30,2,2,4,4,2,2],"ax":19.5,"ay":27.5},"Walk":{"w":40,"h":48,"n":7,"r":8,"d":[6,4,6,6,4,6,4],"ax":19.5,"ay":27.5}},"405":{"s":1,"hv":0,"Idle":{"w":40,"h":48,"n":8,"r":8,"d":[30,12,2,2,2,2,2,12],"ax":19.5,"ay":27.5},"Walk":{"w":40,"h":48,"n":4,"r":8,"d":[10,10,10,10],"ax":19.5,"ay":27.5}},"407":{"s":1,"hv":0,"Idle":{"w":32,"h":48,"n":4,"r":8,"d":[14,16,14,40],"ax":15.5,"ay":27.5},"Walk":{"w":32,"h":48,"n":4,"r":8,"d":[10,10,10,10],"ax":15.5,"ay":27.5}},"422":{"s":0,"hv":0,"Idle":{"w":24,"h":24,"n":3,"r":8,"d":[40,8,8],"ax":11.5,"ay":15.5},"Walk":{"w":32,"h":32,"n":6,"r":8,"d":[8,8,8,8,8,8],"ax":15.5,"ay":19.5}},"436":{"s":1,"hv":1,"Idle":{"w":24,"h":48,"n":10,"r":8,"d":[8,8,8,12,8,8,8,8,12,8],"ax":11.5,"ay":27.5},"Walk":{"w":24,"h":40,"n":6,"r":8,"d":[6,6,8,8,6,6],"ax":11.5,"ay":23.5}},"437":{"s":1,"hv":0,"Idle":{"w":40,"h":48,"n":8,"r":8,"d":[6,6,6,12,8,8,8,8],"ax":19.5,"ay":27.5},"Walk":{"w":24,"h":56,"n":8,"r":8,"d":[4,4,6,6,6,6,4,4],"ax":11.5,"ay":31.5}},"445":{"s":2,"hv":0,"Idle":{"w":48,"h":56,"n":6,"r":8,"d":[40,2,12,10,12,2],"ax":23.5,"ay":31.5},"Walk":{"w":40,"h":48,"n":4,"r":8,"d":[10,10,10,10],"ax":19.5,"ay":27.5}},"448":{"s":1,"hv":0,"Idle":{"w":32,"h":56,"n":6,"r":8,"d":[40,2,2,4,2,2],"ax":15.5,"ay":31.5},"Walk":{"w":32,"h":48,"n":4,"r":8,"d":[6,6,6,6],"ax":15.5,"ay":27.5}},"451":{"s":1,"hv":0,"Idle":{"w":32,"h":32,"n":4,"r":8,"d":[8,40,8,40],"ax":15.5,"ay":19.5},"Walk":{"w":32,"h":32,"n":4,"r":8,"d":[6,6,6,6],"ax":15.5,"ay":19.5}},"453":{"s":1,"hv":0,"Idle":{"w":32,"h":48,"n":7,"r":8,"d":[40,1,2,6,2,1,1],"ax":15.5,"ay":27.5},"Walk":{"w":24,"h":32,"n":4,"r":8,"d":[10,10,10,10],"ax":11.5,"ay":19.5}},"454":{"s":1,"hv":0,"Idle":{"w":32,"h":40,"n":6,"r":8,"d":[40,20,6,6,6,6],"ax":15.5,"ay":23.5},"Walk":{"w":24,"h":40,"n":4,"r":8,"d":[10,10,10,10],"ax":11.5,"ay":23.5}},"485":{"s":2,"hv":0,"Idle":{"w":40,"h":40,"n":8,"r":8,"d":[60,6,6,6,6,6,6,12],"ax":19.5,"ay":23.5},"Walk":{"w":40,"h":40,"n":4,"r":8,"d":[10,10,10,10],"ax":19.5,"ay":23.5}},"487":{"s":2,"hv":0,"Idle":{"w":56,"h":80,"n":2,"r":8,"d":[60,40],"ax":27.5,"ay":43.5},"Walk":{"w":64,"h":80,"n":4,"r":8,"d":[12,12,12,12],"ax":31.5,"ay":43.5}},"491":{"s":1,"hv":0,"Idle":{"w":40,"h":80,"n":7,"r":8,"d":[20,6,6,20,6,6,6],"ax":19.5,"ay":43.5},"Walk":{"w":40,"h":80,"n":8,"r":8,"d":[7,7,9,9,9,7,7,7],"ax":19.5,"ay":42.5}}};

const ROSTER = [
  {dex:25, name:'Pikachu'},
  {dex:133, name:'Eevee'},
  {dex:4, name:'Charmander'},
  {dex:1, name:'Bulbasaur'},
  {dex:7, name:'Squirtle'},
  {dex:6, name:'Charizard'},
  {dex:94, name:'Gengar'},
  {dex:143, name:'Snorlax'},
  {dex:445, name:'Garchomp'},
  {dex:448, name:'Lucario'}
];

const CAMP_HP = {fraco:42, medio:80, forte:130};
const CAMP_DMG = {fraco:8, medio:12, forte:18};
const CAMP_SPD = {fraco:1.55, medio:1.9, forte:2.2};
const BOSS_COL = {
  giratina:'#d2b6ff', gyarados:'#8fd4ff', darkrai:'#c4a0ff', tyranitar:'#e6d39a', heatran:'#ff9a3c'
};
const PLAYER_SPD = 90 / 32;
const PLAYER_HP = 180;

const sheets = {};
const keys = new Set();
const foes = [];
const shots = [];
const floats = [];
const solidMove = new Uint8Array(W * H);
const solidShot = new Uint8Array(W * H);

let camX = 48, camY = 48, scale = 16;
let vw = 1, vh = 1, dpr = 1, time = 0, last = 0, phase = 0;
let firing = false, aim = {x:48, y:50}, note = '', noteT = 0, kos = 0;
let mouse = null;

const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');
const view = document.getElementById('view');

const player = {
  kind:'player', dex:25, name:'Pikachu', x:48, y:48, dir:0, frame:0, ft:0,
  moving:false, hp:PLAYER_HP, maxHp:PLAYER_HP, alive:true, rad:0.5,
  iframes:0, flash:0, cd:0, spawn:'a', lava:0
};

function bodyRad(dex) {
  const w = (ANIM[dex] && ANIM[dex].Idle.w) || 32;
  return Math.max(5, Math.min(26, w * 0.22)) / 16;
}
function ensure(dex) {
  for (const anim of ['Idle', 'Walk']) {
    const key = dex + ':' + anim;
    if (sheets[key]) continue;
    const img = new Image();
    img.src = '../assets/pokemon/' + dex + '/' + anim + '.png';
    sheets[key] = img;
  }
}
function dirFromAngle(a) {
  return ((Math.round((Math.PI / 2 - a) / (Math.PI / 4)) % 8) + 8) % 8;
}
function say(text) { note = text; noteT = 3.2; }

function stampDisc(mask, cx, cy, rad) {
  const x0 = Math.max(0, Math.floor(cx - rad - 1)), x1 = Math.min(W - 1, Math.ceil(cx + rad + 1));
  const y0 = Math.max(0, Math.floor(cy - rad - 1)), y1 = Math.min(H - 1, Math.ceil(cy + rad + 1));
  const r2 = rad * rad;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const nx = Math.max(x, Math.min(cx, x + 1)), ny = Math.max(y, Math.min(cy, y + 1));
    if ((nx - cx) ** 2 + (ny - cy) ** 2 <= r2) mask[y * W + x] = 1;
  }
}
function stampSeg(mask, x0, y0, x1, y1, rad) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    stampDisc(mask, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad);
  }
}
function stampRect(mask, x, y, w, h) {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W - 1, Math.ceil(x + w) - 1), y1 = Math.min(H - 1, Math.ceil(y + h) - 1);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) mask[yy * W + xx] = 1;
}
function buildCover() {
  solidMove.fill(0); solidShot.fill(0);
  for (let i = 0; i < grid.length; i++) {
    const t = grid[i];
    if (!t) { solidMove[i] = 1; solidShot[i] = 1; }
  }
  for (const b of buildings) { stampRect(solidMove, b.x, b.y, b.w, b.h); stampRect(solidShot, b.x, b.y, b.w, b.h); }
  for (const w of walls) {
    const shot = w[4] === 'stone' || w[4] === 'metal';
    const rad = shot ? 0.42 : 0.28;
    stampSeg(solidMove, w[0], w[1], w[2], w[3], rad);
    if (shot) stampSeg(solidShot, w[0], w[1], w[2], w[3], rad);
  }
  for (const tr of trees) { stampDisc(solidMove, tr.x, tr.y, 0.46); stampDisc(solidShot, tr.x, tr.y, 0.46); }
  for (const r of rocks) if (r.s >= 0.55) stampDisc(solidMove, r.x, r.y, 0.28);
  for (const p of places) if (p.kind === 'boss' && p.pillars) {
    for (let k = 0; k < p.pillars; k++) {
      const a = (k / p.pillars) * Math.PI * 2 + 0.15;
      if (onRamp(p, a, p.r)) continue;
      const x = p.x + Math.cos(a) * (p.r - 0.15), y = p.y + Math.sin(a) * (p.r - 0.15);
      const rad = p.marker === 'tomb' ? 0.32 : 0.34;
      stampDisc(solidMove, x, y, rad); stampDisc(solidShot, x, y, rad);
    }
  }
  stampDisc(solidMove, 47, 78.5, 0.85); stampDisc(solidShot, 47, 78.5, 0.85);
  stampDisc(solidMove, 64, 42, 0.4); stampDisc(solidShot, 64, 42, 0.4);
  stampDisc(solidMove, 76, 178, 0.95); stampDisc(solidShot, 76, 178, 0.95);
}
function circleHits(mask, x, y, rad) {
  if (x - rad < 0 || y - rad < 0 || x + rad >= W || y + rad >= H) return true;
  const x0 = Math.floor(x - rad), x1 = Math.floor(x + rad);
  const y0 = Math.floor(y - rad), y1 = Math.floor(y + rad);
  const r2 = rad * rad;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!mask[ty * W + tx]) continue;
    const nx = Math.max(tx, Math.min(x, tx + 1)), ny = Math.max(ty, Math.min(y, ty + 1));
    if ((nx - x) ** 2 + (ny - y) ** 2 < r2) return true;
  }
  return false;
}
function elevBlocks(x0, y0, x1, y1) {
  const tx0 = Math.floor(x0), ty0 = Math.floor(y0), tx1 = Math.floor(x1), ty1 = Math.floor(y1);
  if (tx0 === tx1 && ty0 === ty1) return false;
  if (ty0 < 0 || tx0 < 0 || ty0 >= H || tx0 >= W || ty1 < 0 || tx1 < 0 || ty1 >= H || tx1 >= W) return true;
  const e0 = elev[ty0 * W + tx0], e1 = elev[ty1 * W + tx1];
  if (e0 === e1) return false;
  const t0 = grid[ty0 * W + tx0], t1 = grid[ty1 * W + tx1];
  return t0 !== PATH && t1 !== PATH;
}
function blockedByFoe(ent, x, y) {
  if (ent.kind !== 'player') return false;
  for (const f of foes) {
    if (!f.alive) continue;
    const rr = ent.rad + f.rad * 0.82;
    if ((f.x - x) ** 2 + (f.y - y) ** 2 < rr * rr) return true;
  }
  return false;
}
function feetInDeep(x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
  return grid[ty * W + tx] === DEEP;
}
function canStep(ent, x, y) {
  if (circleHits(solidMove, x, y, ent.rad)) return false;
  if (feetInDeep(x, y)) return false;
  if (elevBlocks(ent.x, ent.y, x, y)) return false;
  if (blockedByFoe(ent, x, y)) return false;
  return true;
}
function slide(ent, dx, dy) {
  const ox = ent.x, oy = ent.y;
  if (dx && canStep(ent, ox + dx, oy)) ent.x = ox + dx;
  if (dy && canStep(ent, ent.x, oy + dy)) ent.y = oy + dy;
}
function nearestFree(x, y, rad) {
  if (!circleHits(solidMove, x, y, rad)) return {x, y};
  for (let r = 0.4; r < 6; r += 0.45) {
    for (let a = 0; a < Math.PI * 2; a += 0.7) {
      const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
      if (!circleHits(solidMove, nx, ny, rad)) return {x:nx, y:ny};
    }
  }
  return {x, y};
}
function speedMul(t) {
  if (t === WATER) return 0.62;
  if (t === SWAMP) return 0.45;
  if (t === LAVA) return 0.78;
  return 1;
}

function spawnFoes() {
  foes.length = 0;
  for (const c of places) if (c.kind === 'camp') {
    c.awake = false; c.told = false; c.cleared = false;
    for (const m of c.mons) {
      const spot = nearestFree(c.x + m.dx, c.y + m.dy, bodyRad(m.dex));
      foes.push({
        kind:'camp', camp:c, dex:m.dex, name:c.name,
        x:spot.x, y:spot.y, hx:spot.x, hy:spot.y,
        dir:0, frame:0, ft:0, moving:false, alive:true, fade:0, flash:0, cd:0.4,
        hp:CAMP_HP[c.tier], maxHp:CAMP_HP[c.tier], rad:bodyRad(m.dex),
        spd:CAMP_SPD[c.tier], dmg:CAMP_DMG[c.tier]
      });
    }
  }
  for (const b of places) if (b.kind === 'boss') {
    b.awake = false; b.told = false;
    foes.push({
      kind:'boss', pit:b, dex:b.dex, name:b.name,
      x:b.x, y:b.y, hx:b.x, hy:b.y,
      dir:0, frame:0, ft:0, moving:false, alive:true, fade:0, flash:0, cd:0.8,
      hp:540, maxHp:540, rad:bodyRad(b.dex), spd:1.55, dmg:28,
      shot:BOSS_COL[b.id] || '#f0d060'
    });
  }
  for (const f of foes) ensure(f.dex);
}

function goSpawn(id) {
  const s = places.find(p => p.kind === 'spawn' && p.id === id);
  if (!s) return;
  const spot = nearestFree(s.x, s.y, player.rad);
  player.x = spot.x; player.y = spot.y; player.spawn = id;
  player.iframes = 1.1; player.alive = true;
  if (player.hp <= 0) player.hp = player.maxHp;
  camX = player.x; camY = player.y;
  document.getElementById('down').hidden = true;
  for (const b of document.querySelectorAll('[data-spawn]')) b.setAttribute('aria-pressed', b.dataset.spawn === id ? 'true' : 'false');
}
function resetAll() {
  spawnFoes();
  shots.length = 0; floats.length = 0;
  player.hp = player.maxHp; player.alive = true; player.iframes = 1.2; player.flash = 0;
  document.getElementById('down').hidden = true;
  kos = 0;
  say('Inimigos de volta aos postos.');
}
function revive() { goSpawn(player.spawn); player.hp = player.maxHp; say('De volta à queda.'); }

function stepAnim(a, dt) {
  const spec = ANIM[a.dex];
  if (!spec) return;
  const anim = a.moving && a.alive ? 'Walk' : 'Idle';
  const meta = spec[anim];
  if (a._anim !== anim) { a._anim = anim; a.frame = 0; a.ft = 0; }
  if (!a.alive) return;
  a.ft += dt * 60;
  const dur = meta.d[a.frame] || 8;
  if (a.ft >= dur) {
    a.ft -= dur;
    a.frame++;
    if (a.frame >= meta.n) a.frame = 0;
  }
}
function face(a, ang) { if (Number.isFinite(ang)) a.dir = dirFromAngle(ang); }

function applyDamage(ent, dmg, fromX, fromY, opts) {
  opts = opts || {};
  if (!ent.alive || dmg <= 0) return;
  if (opts.respectIframe && ent.iframes > 0) return;
  ent.hp -= dmg;
  ent.flash = 0.12;
  if (opts.iframe) ent.iframes = opts.iframe;
  if (opts.knock && ent.kind !== 'boss') {
    const ang = Math.atan2(ent.y - fromY, ent.x - fromX);
    const dist = ent.kind === 'player' ? 0.42 : 0.2;
    slide(ent, Math.cos(ang) * dist, Math.sin(ang) * dist);
  }
  floats.push({x:ent.x, y:ent.y - 0.7, t:0.7, text:String(Math.round(dmg)), color:ent.kind === 'player' ? '#ff8d7a' : '#fff6d0'});
  if (floats.length > 30) floats.shift();
  if (ent.hp <= 0) {
    ent.hp = 0; ent.alive = false; ent.fade = 0.5; ent.moving = false;
    if (ent.kind === 'player') {
      document.getElementById('down').hidden = false;
      say('Você caiu.');
    } else {
      kos++;
      if (ent.kind === 'boss') say(ent.name + ' caiu.');
      else if (ent.camp && !foes.some(f => f.camp === ent.camp && f.alive)) {
        ent.camp.cleared = true;
        say(ent.camp.name + ' ficou vazio.');
      }
    }
  }
}

function launch(x, y, ang, speed, dmg, team, color, rad) {
  shots.push({
    x:x + Math.cos(ang) * 0.45, y:y + Math.sin(ang) * 0.45,
    vx:Math.cos(ang) * speed, vy:Math.sin(ang) * speed,
    dmg, team, color, r:rad, life:0.9
  });
}
function tryShoot() {
  if (!player.alive || player.cd > 0) return;
  const ang = Math.atan2(aim.y - player.y, aim.x - player.x);
  face(player, ang);
  player.cd = 0.26;
  launch(player.x, player.y, ang, 13, 26, 'player', '#ffe566', 0.18);
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    let dead = s.life <= 0 || circleHits(solidShot, s.x, s.y, s.r * 0.6);
    if (!dead && s.team === 'player') {
      let best = null, bd = 1e9;
      for (const f of foes) {
        if (!f.alive) continue;
        const d = Math.hypot(f.x - s.x, f.y - s.y);
        const need = f.rad * 0.62 + s.r;
        if (d < need && d < bd) { best = f; bd = d; }
      }
      if (best) { applyDamage(best, s.dmg, s.x, s.y, {knock:true}); dead = true; }
    } else if (!dead && s.team === 'foe' && player.alive) {
      if (Math.hypot(player.x - s.x, player.y - s.y) < player.rad + s.r) {
        applyDamage(player, s.dmg, s.x, s.y, {knock:true, respectIframe:true, iframe:0.45});
        dead = true;
      }
    }
    if (dead) shots.splice(i, 1);
  }
}

function updatePlayer(dt) {
  if (player.iframes > 0) player.iframes -= dt;
  if (player.flash > 0) player.flash -= dt;
  if (player.cd > 0) player.cd -= dt;
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  player.moving = false;
  if (player.alive && (x || y)) {
    const m = Math.hypot(x, y);
    const t = gAt(Math.floor(player.x), Math.floor(player.y));
    const sp = PLAYER_SPD * speedMul(t) * dt;
    slide(player, x / m * sp, y / m * sp);
    player.moving = true;
    face(player, Math.atan2(y, x));
  } else if (mouse) face(player, Math.atan2(aim.y - player.y, aim.x - player.x));
  if (player.alive && gAt(Math.floor(player.x), Math.floor(player.y)) === LAVA) {
    player.lava += dt;
    if (player.lava >= 0.4) {
      player.lava = 0;
      applyDamage(player, 8, player.x, player.y - 0.2, {});
    }
  } else player.lava = 0;
  if (player.alive && (firing || keys.has('Space'))) tryShoot();
  stepAnim(player, dt);
}

function updateFoes(dt) {
  if (player.alive) {
    for (const c of places) if (c.kind === 'camp') {
      const R = TIER[c.tier].r;
      const d = Math.hypot(player.x - c.x, player.y - c.y);
      if (!c.awake && d <= R && foes.some(f => f.camp === c && f.alive)) {
        c.awake = true;
        if (!c.told) { c.told = true; say(c.name + ' acordou.'); }
      } else if (c.awake && d > R * 1.2) {
        const away = !foes.some(f => f.camp === c && f.alive && Math.hypot(f.x - f.hx, f.y - f.hy) > 0.4);
        if (away) c.awake = false;
      }
    }
  }
  for (const f of foes) {
    if (f.flash > 0) f.flash -= dt;
    if (!f.alive) { f.fade -= dt; continue; }
    f.cd -= dt;
    if (f.kind === 'camp') {
      const R = TIER[f.camp.tier].r;
      const homeD = Math.hypot(f.x - f.hx, f.y - f.hy);
      const pd = Math.hypot(player.x - f.x, player.y - f.y);
      const campD = Math.hypot(player.x - f.camp.x, player.y - f.camp.y);
      const chase = player.alive && f.camp.awake && homeD < R * 1.45 && campD < R * 1.45;
      let tx = f.hx, ty = f.hy;
      if (chase) { tx = player.x; ty = player.y; }
      const dx = tx - f.x, dy = ty - f.y, dist = Math.hypot(dx, dy);
      const reach = player.rad + f.rad * 0.55 + 0.15;
      f.moving = false;
      if (dist > (chase ? reach : 0.12)) {
        const sp = f.spd * speedMul(gAt(Math.floor(f.x), Math.floor(f.y))) * dt;
        const step = Math.min(sp, dist);
        slide(f, dx / dist * step, dy / dist * step);
        f.moving = true;
        face(f, Math.atan2(dy, dx));
      } else if (chase) {
        face(f, Math.atan2(player.y - f.y, player.x - f.x));
        if (f.cd <= 0 && player.alive) {
          f.cd = 0.85;
          applyDamage(player, f.dmg, f.x, f.y, {knock:true, respectIframe:true, iframe:0.4});
        }
      } else face(f, Math.atan2(f.hy - f.y, f.hx - f.x));
    } else {
      const pit = f.pit;
      const pd = Math.hypot(player.x - pit.x, player.y - pit.y);
      if (player.alive && pd < pit.r + 2.4) {
        if (!pit.awake) { pit.awake = true; if (!pit.told) { pit.told = true; say(f.name + ' percebeu você.'); } }
      } else if (pd > pit.r + 6) pit.awake = false;
      const wantX = pit.awake ? player.x : f.hx;
      const wantY = pit.awake ? player.y : f.hy;
      const dx = wantX - f.x, dy = wantY - f.y, dist = Math.hypot(dx, dy);
      f.moving = false;
      if (dist > 0.2) {
        const step = Math.min(f.spd * dt, dist);
        f.x += dx / dist * step; f.y += dy / dist * step;
        f.moving = true;
        face(f, Math.atan2(dy, dx));
      }
      const max = Math.max(0.4, pit.r - 1.15);
      const lx = f.x - pit.x, ly = f.y - pit.y, ld = Math.hypot(lx, ly) || 1;
      if (ld > max) { f.x = pit.x + lx / ld * max; f.y = pit.y + ly / ld * max; }
      if (pit.awake && player.alive) {
        const touch = Math.hypot(player.x - f.x, player.y - f.y);
        if (touch < player.rad + f.rad * 0.5 + 0.2 && f.cd <= 0) {
          f.cd = 0.9;
          applyDamage(player, f.dmg, f.x, f.y, {knock:true, respectIframe:true, iframe:0.45});
        } else if (f.cd <= 0 && touch < pit.r + 4) {
          f.cd = 1.25;
          const ang = Math.atan2(player.y - f.y, player.x - f.x);
          face(f, ang);
          launch(f.x, f.y, ang, 7.5, 18, 'foe', f.shot, 0.26);
        }
      }
    }
    stepAnim(f, dt);
  }
  for (const f of foes) {
    if (!f.alive || f.kind !== 'camp') continue;
    for (const o of foes) {
      if (o === f || !o.alive || o.kind !== 'camp') continue;
      const dx = f.x - o.x, dy = f.y - o.y, d = Math.hypot(dx, dy);
      const min = (f.rad + o.rad) * 0.65;
      if (d > 0.01 && d < min) slide(f, dx / d * (min - d) * 0.35, dy / d * (min - d) * 0.35);
    }
  }
}

function screenToWorld(sx, sy) {
  return {x:(sx - vw / 2) / scale + camX, y:(sy - vh / 2) / scale + camY};
}
function origin() {
  return {
    ox:Math.round((vw / 2 - camX * scale) * dpr) / dpr,
    oy:Math.round((vh / 2 - camY * scale) * dpr) / dpr
  };
}
function resize() {
  const r = view.getBoundingClientRect();
  vw = Math.max(1, r.width); vh = Math.max(1, r.height);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
}
function zoomBy(f) { scale = Math.max(6, Math.min(22, scale * f)); }

function paintActor(g, a) {
  if (!a.alive && a.fade <= 0) return;
  const spec = ANIM[a.dex];
  if (!spec) return;
  const anim = a.moving && a.alive ? 'Walk' : 'Idle';
  const meta = spec[anim];
  const img = sheets[a.dex + ':' + anim];
  const ready = img && img.complete && img.naturalWidth;
  g.save();
  g.globalAlpha = a.alive ? 1 : Math.max(0, a.fade / 0.5);
  const iw = spec.Idle.w;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(a.x * T, a.y * T, Math.max(8, iw * 0.28), Math.max(4, iw * 0.1), 0, 0, Math.PI * 2);
  g.fill();
  const bob = spec.hv && a.alive ? Math.sin(time * 3 + a.x * 2) * 2.5 : 0;
  if (!ready) {
    g.fillStyle = a.kind === 'boss' ? '#f0d060' : a.kind === 'player' ? '#ffe566' : '#9dffc8';
    g.beginPath();
    g.arc(a.x * T, a.y * T - 14, 8, 0, Math.PI * 2);
    g.fill();
    g.restore();
    return;
  }
  const frame = Math.min(a.frame, meta.n - 1);
  const row = Math.min(a.dir, (meta.r || 8) - 1);
  if (a.flash > 0) g.filter = 'brightness(7)';
  g.drawImage(img, frame * meta.w, row * meta.h, meta.w, meta.h,
    Math.round(a.x * T - meta.ax), Math.round(a.y * T - meta.ay + bob), meta.w, meta.h);
  g.filter = 'none';
  g.restore();
}

function see(x, y, x0, y0, x1, y1) { return x > x0 && x < x1 && y > y0 && y < y1; }

function drawWorld() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = scale < 14;
  ctx.fillStyle = '#07060c';
  ctx.fillRect(0, 0, vw, vh);
  const {ox, oy} = origin();
  ctx.drawImage(ground, 0, 0, ground.width, ground.height, ox, oy, Math.round(W * scale), Math.round(H * scale));
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale / T, scale / T);
  const margin = 12;
  const x0 = camX - vw / 2 / scale - margin, y0 = camY - vh / 2 / scale - margin;
  const x1 = camX + vw / 2 / scale + margin, y1 = camY + vh / 2 / scale + margin;
  const bag = [];
  const add = (y, fn) => bag.push({y, fn});
  for (const r of rocks) if (see(r.x, r.y, x0, y0, x1, y1)) add(r.y, g => drawRock(g, r));
  for (const c of crystals) if (see(c.x, c.y, x0, y0, x1, y1)) add(c.y, g => drawCrystal(g, c));
  for (const tr of trees) if (see(tr.x, tr.y, x0, y0, x1, y1)) add(tr.y, g => drawTree(g, tr));
  for (const w of walls) if (see((w[0] + w[2]) / 2, (w[1] + w[3]) / 2, x0, y0, x1, y1)) add(Math.max(w[1], w[3]), g => drawWall(g, w));
  for (const b of buildings) if (see(b.x + b.w / 2, b.y + b.h, x0, y0, x1, y1)) add(b.y + b.h, g => b.kind === 'tower' ? drawTower(g, b) : drawHouse(g, b));
  if (see(47, 78, x0, y0, x1, y1)) add(78.5, g => drawFountain(g, 47, 78.5));
  if (see(64, 42, x0, y0, x1, y1)) add(42, g => drawShrine(g, 64, 42));
  if (see(76, 178, x0, y0, x1, y1)) add(182, g => drawWreck(g, 76, 178));
  for (const p of places) if (p.kind === 'boss' && p.pillars) {
    for (let k = 0; k < p.pillars; k++) {
      const a = (k / p.pillars) * Math.PI * 2 + 0.15;
      if (onRamp(p, a, p.r)) continue;
      const x = p.x + Math.cos(a) * (p.r - 0.15), y = p.y + Math.sin(a) * (p.r - 0.15);
      if (!see(x, y, x0, y0, x1, y1)) continue;
      add(y, g => p.marker === 'tomb' ? drawTomb(g, x, y) : drawPillar(g, x, y));
    }
  }
  for (const c of places) if (c.kind === 'camp' && see(c.x, c.y, x0, y0, x1, y1)) {
    add(c.y, g => drawCampDress(g, c));
    if (c.fire) add(c.y + 0.05, g => {
      const f = 0.7 + 0.3 * Math.sin(time * 9 + c.x);
      g.fillStyle = 'rgba(255,150,40,' + (0.55 + f * 0.35) + ')';
      g.beginPath(); g.arc(c.x * T, c.y * T, 5 * f, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff2c0'; g.fillRect(c.x * T - 1, c.y * T - 2, 3, 3);
    });
  }
  for (const c of chests) if (see(c.x, c.y, x0, y0, x1, y1)) add(c.y, g => drawChest(g, c));
  for (const f of foes) if (f.alive || f.fade > 0) if (see(f.x, f.y, x0, y0, x1, y1)) add(f.y, g => paintActor(g, f));
  if (player.alive || player.hp <= 0) add(player.y + 0.01, g => paintActor(g, player));
  bag.sort((a, b) => a.y - b.y);
  for (const it of bag) it.fn(ctx);
  ctx.restore();

  for (const g of glints) {
    const a = 0.15 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.2 + g.x * 3 + g.y));
    ctx.fillStyle = 'rgba(230,245,255,' + a + ')';
    ctx.fillRect(ox + g.x * scale, oy + g.y * scale, Math.max(1, scale * 0.18), Math.max(1, scale * 0.12));
  }
  for (const g of lavaglow) {
    const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 4 + g.x * 5));
    ctx.fillStyle = 'rgba(255,190,70,' + a + ')';
    const s = Math.max(2, scale * 0.4);
    ctx.fillRect(ox + g.x * scale - s / 2, oy + g.y * scale - s / 2, s, s);
  }
  const showRings = document.getElementById('rings').checked;
  if (showRings) {
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    for (const c of places) if (c.kind === 'camp') {
      const R = TIER[c.tier].r;
      if (Math.hypot(player.x - c.x, player.y - c.y) > R * 2.2 && !c.awake) continue;
      ctx.strokeStyle = TIER[c.tier].col;
      ctx.globalAlpha = c.awake ? 0.9 : 0.45;
      ctx.beginPath();
      ctx.arc(ox + c.x * scale, oy + c.y * scale, R * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
  }
  for (const s of shots) {
    ctx.fillStyle = s.color;
    const px = ox + s.x * scale, py = oy + s.y * scale, rad = Math.max(2, s.r * scale);
    ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
  }
  for (const f of floats) {
    ctx.globalAlpha = Math.max(0, f.t / 0.7);
    ctx.fillStyle = f.color;
    ctx.font = '12px Silk, ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, ox + f.x * scale, oy + f.y * scale);
    ctx.globalAlpha = 1;
  }
  if (phase > 0) drawZone();
  drawBars(ox, oy);
  drawMini();
}
function drawBars(ox, oy) {
  const list = [];
  if (player.alive) list.push(player);
  for (const f of foes) if (f.alive && (f.hp < f.maxHp || (f.kind === 'camp' && f.camp.awake) || (f.kind === 'boss' && f.pit.awake))) list.push(f);
  for (const a of list) {
    const spec = ANIM[a.dex];
    const top = spec ? spec.Idle.ay * scale / T : 28;
    const x = ox + a.x * scale, y = oy + a.y * scale - top - 8;
    const w = a.kind === 'boss' ? 46 : a.kind === 'player' ? 36 : 28;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(x - w / 2, y, w, 4);
    const k = Math.max(0, a.hp / a.maxHp);
    ctx.fillStyle = a.kind === 'player' ? (k < 0.35 ? '#ff6b5a' : '#7dffb3') : a.kind === 'boss' ? '#f0d060' : '#ff8d7a';
    ctx.fillRect(x - w / 2, y, w * k, 4);
  }
}
function drawZone() {
  const ph = PHASES[phase];
  if (!ph || !ph.r) return;
  const {ox, oy} = origin();
  const cx = ox + ph.x * scale, cy = oy + ph.y * scale, rad = ph.r * scale;
  const far = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy)) + 40;
  const g = ctx.createRadialGradient(cx, cy, rad, cx, cy, Math.max(rad + 30, far));
  g.addColorStop(0, 'rgba(180,140,255,0)');
  g.addColorStop(0.06, 'rgba(170,110,255,.42)');
  g.addColorStop(0.28, 'rgba(46,12,78,.62)');
  g.addColorStop(1, 'rgba(8,2,16,.78)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);
  ctx.strokeStyle = '#f0e6ff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
}
function drawMini() {
  const S = 148, x = vw - S - 12, y = 12;
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = 'rgba(7,6,12,.9)';
  ctx.fillRect(x - 4, y - 4, S + 8, S + 8);
  ctx.drawImage(ground, x, y, S, S);
  ctx.imageSmoothingEnabled = false;
  const dot = (tx, ty, col, r) => {
    ctx.fillStyle = col;
    ctx.fillRect(x + tx / W * S - r / 2, y + ty / H * S - r / 2, r, r);
  };
  for (const f of foes) if (f.alive) dot(f.x, f.y, f.kind === 'boss' ? '#f0d060' : (f.camp && f.camp.awake ? '#ff6b5a' : '#9aa'), 3);
  dot(player.x, player.y, '#7dffb3', 5);
  ctx.strokeStyle = '#fff6d0';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, S, S);
}

function hud() {
  const bar = document.getElementById('hpbar');
  const k = Math.max(0, player.hp / player.maxHp);
  bar.style.width = (k * 100) + '%';
  bar.style.background = k < 0.35 ? '#ff6b5a' : '#7dffb3';
  const alive = foes.filter(f => f.alive).length;
  let line = player.name + '  ' + Math.ceil(player.hp) + '/' + player.maxHp + '  ·  ' + kos + ' fora  ·  ' + alive + ' em campo  ·  ' + Math.round(player.x) + ', ' + Math.round(player.y);
  const t = gAt(Math.floor(player.x), Math.floor(player.y));
  if (t === LAVA) line += '  ·  a lava queima';
  else if (t === WATER || t === DEEP) line += '  ·  água lenta';
  else if (t === SWAMP) line += '  ·  pântano lento';
  if (noteT > 0) line = note + '  ·  ' + line;
  document.getElementById('status').textContent = line;
  const near = chests.find(c => Math.hypot(c.x - player.x, c.y - player.y) < 1.35);
  document.getElementById('chest').textContent = near ? (near.tier === 'griseous' ? 'Baú griseous' : near.tier === 'raro' ? 'Baú raro' : 'Baú comum') + ' — ainda sem loot' : '';
}

function frame(dt) {
  if (mouse) aim = screenToWorld(mouse.x, mouse.y);
  updatePlayer(dt);
  updateFoes(dt);
  updateShots(dt);
  for (let i = floats.length - 1; i >= 0; i--) {
    floats[i].t -= dt; floats[i].y -= dt * 0.8;
    if (floats[i].t <= 0) floats.splice(i, 1);
  }
  if (noteT > 0) noteT -= dt;
  camX += (player.x - camX) * Math.min(1, dt * 7);
  camY += (player.y - camY) * Math.min(1, dt * 7);
  drawWorld();
  hud();
}

function localPt(e) {
  const r = canvas.getBoundingClientRect();
  return {x:e.clientX - r.left, y:e.clientY - r.top};
}
function typing(e) {
  const t = e.target;
  return t && (t.tagName === 'SELECT' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  mouse = localPt(e);
  aim = screenToWorld(mouse.x, mouse.y);
  if (e.button === 0) { firing = true; tryShoot(); }
});
window.addEventListener('pointerup', () => { firing = false; });
canvas.addEventListener('pointermove', e => { mouse = localPt(e); });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
}, {passive:false});
window.addEventListener('keydown', e => {
  if (typing(e)) return;
  if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.key === 'r' || e.key === 'R') revive();
  else if (e.key === '+' || e.key === '=') zoomBy(1.12);
  else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.12);
  else if (e.key >= '1' && e.key <= '4') goSpawn('abcd'[e.key - 1]);
});
window.addEventListener('keyup', e => { keys.delete(e.code); });
window.addEventListener('blur', () => { keys.clear(); firing = false; });

document.getElementById('mon').addEventListener('change', e => {
  const dex = +e.target.value;
  const row = ROSTER.find(r => r.dex === dex);
  player.dex = dex; player.name = row ? row.name : 'Pokémon';
  player.rad = bodyRad(dex); player.frame = 0;
  ensure(dex);
  const spot = nearestFree(player.x, player.y, player.rad);
  player.x = spot.x; player.y = spot.y;
});
for (const b of document.querySelectorAll('[data-spawn]')) b.addEventListener('click', () => goSpawn(b.dataset.spawn));
document.getElementById('reset').addEventListener('click', resetAll);
document.getElementById('revive').addEventListener('click', revive);
for (const b of document.querySelectorAll('[data-phase]')) b.addEventListener('click', () => {
  phase = +b.dataset.phase;
  for (const o of document.querySelectorAll('[data-phase]')) o.setAttribute('aria-pressed', o === b ? 'true' : 'false');
  if (phase > 0) say(PHASES[phase].name + ' — círculo de exemplo, ainda não machuca.');
});
document.getElementById('zin').addEventListener('click', () => zoomBy(1.15));
document.getElementById('zout').addEventListener('click', () => zoomBy(1 / 1.15));
for (const b of document.querySelectorAll('button')) b.addEventListener('click', () => b.blur());

new ResizeObserver(resize).observe(view);
window.addEventListener('error', e => {
  const el = document.getElementById('err');
  if (el) el.textContent = e.message || String(e.error || e);
});

function bootPlay() {
  for (const row of ROSTER) ensure(row.dex);
  buildTerrain();
  paintGround();
  buildCover();
  spawnFoes();
  player.rad = bodyRad(player.dex);
  goSpawn('a');
  resize();
  requestAnimationFrame(function loop(ts) {
    requestAnimationFrame(loop);
    if (document.hidden) { last = ts; return; }
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0);
    last = ts; time += dt;
    frame(dt);
  });
}
try { bootPlay(); }
catch (err) {
  const el = document.getElementById('err');
  if (el) el.textContent = err.stack || err.message;
}
