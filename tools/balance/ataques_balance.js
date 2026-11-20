#!/usr/bin/env node
/* ataques_balance.js — harness ANALÍTICO de balanceamento de ataques.
 *
 * Carrega o catálogo (js/data/moves*.js) num sandbox e calcula, por ataque e nível
 * (1..5 e evoluído), o DPS teórico — sem simular a partida. Serve para:
 *   1. achar ataques fora da curva (comparação com a mediana do mesmo nível);
 *   2. conferir que uma refatoração NÃO mudou o catálogo (snapshot).
 *
 * Uso:
 *   node tools/balance/ataques_balance.js                  # tabela de todos os tipos
 *   node tools/balance/ataques_balance.js --type flying    # só um tipo
 *   node tools/balance/ataques_balance.js --move air-slash # detalhe de um ataque
 *   node tools/balance/ataques_balance.js --json           # saída JSON
 *   node tools/balance/ataques_balance.js --snapshot-update  # grava tools/balance/moves.snapshot.json
 *   node tools/balance/ataques_balance.js --snapshot-check   # compara com o snapshot (exit 1 se mudou)
 *
 * MODELO (todas as hipóteses estão aqui; ajuste-as aqui):
 *   dps_st  = dano × acertos por lançamento num único alvo ÷ ciclo
 *   dps_aoe = dps_st × alvos atingidos (área ÷ densidade, ou perfuração/saltos)
 *   score   = média geométrica de dps_st e dps_aoe (um número para ordenar)
 * Não modelado (aparece na coluna "extras"): burn/poison/infest/slow/stun, explosões
 * secundárias (blast, splash, edgeBlast…), crit, leech, escudos. O DPS destes
 * ataques está SUBESTIMADO — pese isso ao julgar um outlier.
 * Ignora: bônus do treinador, maestria, tier de raridade, ataque do Pokémon.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SNAP = path.join(__dirname, 'moves.snapshot.json');

// ---- hipóteses do modelo -------------------------------------------------
const RHO = 1 / (60 * 60);        // densidade de inimigos: 1 por 60×60 px
const MAX_TARGETS = 12;           // teto de alvos num único golpe
const OUTLIER_HI = 1.6, OUTLIER_LO = 0.6;   // faixa aceita do score vs mediana global

// ---- carregar o catálogo -------------------------------------------------
/** Arquivos do catálogo, na ordem de carga: um por tipo (js/data/moves/<tipo>.js) e depois o motor (js/data/moves.js). */
function moveFiles() {
  const dir = path.join(ROOT, 'js', 'data', 'moves');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => path.join(dir, f)) : [];
  files.push(path.join(ROOT, 'js', 'data', 'moves.js'));
  return files;
}

function loadMoves() {
  const G = { Rarity: { mult: () => 1 }, Mons: null };
  const ctx = vm.createContext({ G, console, Math, performance: { now: () => 0 } });
  for (const f of moveFiles()) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
  if (!G.Moves) throw new Error('G.Moves não foi definido — conferir moveFiles()');
  return G.Moves;
}

// ---- modelo de DPS -------------------------------------------------------
const clampT = n => Math.max(1, Math.min(MAX_TARGETS, n));
const circle = r => clampT(Math.PI * r * r * RHO);
const sector = (r, arc) => clampT(0.5 * Math.min(arc || 2.4, 6.2832) * r * r * RHO);
const line = (len, w) => clampT(len * w * RHO);

const NOT_MODELED = ['burn', 'poison', 'infest', 'slow', 'stun', 'blast', 'splash', 'edgeBlast', 'endBlast', 'splinter',
  'hop', 'arcVines', 'leech', 'crit', 'leafShield', 'unbalance', 'twin', 'curse', 'flame', 'rapid', 'both', 'boomerang',
  'knock', 'pull'];

/** Devolve { hits, targets, cycle, conf } para um ataque (instância já com nível aplicado). */
function model(s) {
  const dur = s.dur || 0, cd = s.cd || 1, R = s.radius || 0, W = s.width || 0;
  const n = Math.max(1, s.count || 1);
  const pierceT = clampT(1 + (s.pierce || 0));
  let hits = 1, targets = 1, cycle = cd, conf = 'alta';
  switch (s.kind) {
    case 'projectile': case 'homing': case 'cone': {
      const per = s.hitsMax > 0 ? ((s.hitsMin || 1) + s.hitsMax) / 2 : 1;
      hits = n * per; targets = pierceT; break;
    }
    case 'bounce': hits = n; targets = clampT(1 + (s.bounce || 0)); conf = 'média'; break;
    case 'nova': hits = Math.max(1, n * 0.3); targets = pierceT * clampT(n * 0.5); conf = 'média'; break;
    case 'melee': targets = sector(R, s.arc); break;
    case 'gust': targets = sector(R, s.arc); break;
    case 'sting': hits = n; targets = sector(R, 1.2); conf = 'média'; break;
    case 'shove': case 'pulse': case 'stun': targets = circle(R); break;
    case 'spin': hits = n; targets = circle(R); break;
    case 'aura': targets = circle(R); conf = 'média'; break;
    case 'dash': targets = line(R, W || 34); break;
    case 'beam': targets = line(R, W || 20); conf = 'média'; break;
    case 'charge': {
      const t = s.charge || 1;
      hits = Math.max(1, dur / 0.12); targets = line(R || 300, W || 30); cycle = cd + t; conf = 'média'; break;
    }
    case 'jet': hits = Math.max(1, dur / (s.rate || 0.085)); targets = sector(R, 0.9); cycle = Math.max(cd, dur); conf = 'média'; break;
    case 'sweep': hits = Math.max(1, dur / (s.rate || 0.12)); targets = line(s.range || 300, W || 18) * 0.5; cycle = Math.max(cd, dur); conf = 'média'; break;
    case 'orbit': {
      const rehit = Math.max(0.12, cd), rev = (s.speed || 2.8) / 6.2832;
      hits = n * Math.min(1 / rehit, rev); cycle = 1; targets = circle(R * 0.6); conf = 'média'; break;
    }
    case 'boomerang': hits = 2; targets = line(R, 24); conf = 'média'; break;
    case 'chain': targets = clampT(1 + n); conf = 'média'; break;
    case 'mine': hits = 1; targets = circle(R || 40) * Math.min(n, 3); conf = 'baixa'; break;
    case 'meteor': hits = 1; targets = circle(R || 40) * Math.min(n, 3); conf = 'baixa'; break;
    case 'turret':
      if (s.decoy) { hits = 1; targets = circle(R || 64); conf = 'baixa'; break; }       // Sustituto: boneco isca, o dano é o estouro
      hits = (cd / (s.rate || 0.6)) * Math.min(n, Math.max(1, dur / cd)); targets = pierceT; conf = 'média'; break;
    case 'trail': hits = n; targets = circle(R || 30); conf = 'baixa'; break;
    case 'quake': hits = 1; targets = clampT(n * circle(R || 40) * 0.5); conf = 'baixa'; break;
    case 'vortex': hits = Math.max(1, dur / 0.5); targets = circle(R); conf = 'baixa'; break;
    case 'buff': return null;
    default: conf = 'baixa';
  }
  targets = Math.min(MAX_TARGETS, targets);
  return { hits, targets, cycle: Math.max(0.05, cycle), conf };
}

function metrics(s) {
  const m = model(s);
  if (!m) return null;
  const dmg = s.dmg || 0;
  const st = dmg * m.hits / m.cycle;
  const aoe = st * m.targets;
  return { st, aoe, score: Math.sqrt(st * aoe), hits: m.hits, targets: m.targets, cycle: m.cycle, conf: m.conf };
}

// ---- coleta --------------------------------------------------------------
function collect(Moves) {
  const rows = [];
  for (const def of Moves.ALL) {
    const row = { id: def.id, name: def.name, type: def.type, kind: def.kind, levels: [], extras: [] };
    for (const k of NOT_MODELED) if (def[k]) row.extras.push(k);
    if (def.kind === 'buff') { row.buff = true; rows.push(row); continue; }
    for (let l = 1; l <= def.maxLvl; l++) row.levels.push(metrics(Moves.instance(def.id, l)));
    row.evo = null;
    if (Moves.EVO[def.id]) {
      const s = Moves.instance(def.id, def.maxLvl);
      if (Moves.evolve(s)) row.evo = metrics(s);
    }
    rows.push(row);
  }
  return rows;
}

function median(a) {
  const b = a.filter(x => x > 0).sort((x, y) => x - y);
  return b.length ? b[Math.floor(b.length / 2)] : 0;
}

/** Mediana global do score por posição de nível (0..maxLvl-1) e para o evoluído. */
function baselines(rows) {
  const out = { lvl: [], evo: 0 };
  for (let i = 0; i < 6; i++) out.lvl[i] = median(rows.flatMap(r => (r.levels[i] ? [r.levels[i].score] : [])));
  out.evo = median(rows.flatMap(r => (r.evo ? [r.evo.score] : [])));
  return out;
}

// ---- snapshot ------------------------------------------------------------
function snapshot(Moves) {
  const out = {};
  for (const def of Moves.ALL) {
    const e = { def: JSON.parse(JSON.stringify(Object.assign({}, def, { ups: undefined }))), ups: def.ups.map(u => ({ t: u.t, m: u.m })) , levels: [] };
    for (let l = 1; l <= def.maxLvl; l++) {
      const s = Moves.instance(def.id, l);
      delete s.def; delete s.ups;
      e.levels.push(JSON.parse(JSON.stringify(s)));
    }
    if (Moves.EVO[def.id]) {
      const s = Moves.instance(def.id, def.maxLvl);
      if (Moves.evolve(s)) { delete s.def; delete s.ups; e.evolved = JSON.parse(JSON.stringify(s)); }
      e.evo = Moves.EVO[def.id];
    }
    out[def.id] = e;
  }
  return { count: Moves.ALL.length, pool: Moves.POOL, moves: out };
}

function diff(a, b, pathStr, out) {
  if (a === b) return;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) { out.push(`${pathStr}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`); return; }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) diff(a[k], b[k], `${pathStr}.${k}`, out);
}

// ---- saída ---------------------------------------------------------------
const f1 = x => (x == null ? '   –' : x >= 100 ? x.toFixed(0).padStart(4) : x.toFixed(1).padStart(4));
const ratioMark = r => (r > OUTLIER_HI ? ' ▲' : r < OUTLIER_LO ? ' ▼' : '  ');

function printTable(rows, base, only) {
  const byType = {};
  for (const r of rows) (byType[r.type] = byType[r.type] || []).push(r);
  console.log(`Mediana global do score — nv1: ${base.lvl[0].toFixed(1)}  nv5: ${base.lvl[4].toFixed(1)}  evo: ${base.evo.toFixed(1)}`);
  console.log(`Faixa aceita: ×${OUTLIER_LO} a ×${OUTLIER_HI} da mediana. ▲ forte demais, ▼ fraco demais. conf: confiança do modelo.\n`);
  for (const type of Object.keys(byType).sort()) {
    if (only && only !== type) continue;
    const list = byType[type];
    const med1 = median(list.flatMap(r => (r.levels[0] ? [r.levels[0].score] : [])));
    console.log(`== ${type.toUpperCase()} (${list.length} ataques, mediana do tipo nv1: ${med1.toFixed(1)}) ==`);
    console.log('id                 kind        conf   nv1 st/aoe      nv5 st/aoe      evo st/aoe      sc1/glob  sc5/glob  extras');
    for (const r of list) {
      if (r.buff) { console.log(`${r.id.padEnd(18)} ${r.kind.padEnd(11)} (buff, sem dano)`); continue; }
      const a = r.levels[0], b = r.levels[r.levels.length - 1], e = r.evo;
      const r1 = a.score / base.lvl[0], r5 = b.score / (base.lvl[4] || 1);
      console.log(`${r.id.padEnd(18)} ${r.kind.padEnd(11)} ${a.conf.padEnd(5)}  ${f1(a.st)}/${f1(a.aoe)}      ${f1(b.st)}/${f1(b.aoe)}      ${e ? f1(e.st) + '/' + f1(e.aoe) : '      –     '}   ` +
        `${r1.toFixed(2)}${ratioMark(r1)}    ${r5.toFixed(2)}${ratioMark(r5)}    ${r.extras.join(',')}`);
    }
    console.log('');
  }
}

function printDetail(r, Moves) {
  console.log(`${r.id} (${r.name}) — tipo ${r.type}, kind ${r.kind}, extras não modelados: ${r.extras.join(', ') || 'nenhum'}`);
  if (r.buff) { console.log('buff: sem dano'); return; }
  const def = Moves.BY_ID[r.id];
  r.levels.forEach((m, i) => {
    const s = Moves.instance(r.id, i + 1);
    console.log(`  nv${i + 1}  dmg ${s.dmg}  cd ${(+s.cd).toFixed(2)}  acertos ${m.hits.toFixed(1)}  alvos ${m.targets.toFixed(1)}  ciclo ${m.cycle.toFixed(2)}s  st ${m.st.toFixed(1)}  aoe ${m.aoe.toFixed(1)}  score ${m.score.toFixed(1)}   ← ${i ? def.ups[i - 1].t : 'base'}`);
  });
  if (r.evo) console.log(`  evo   st ${r.evo.st.toFixed(1)}  aoe ${r.evo.aoe.toFixed(1)}  score ${r.evo.score.toFixed(1)}`);
}

// ---- main ----------------------------------------------------------------
function main() {
  const args = process.argv.slice(2);
  const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const Moves = loadMoves();

  if (args.includes('--snapshot-update')) {
    fs.writeFileSync(SNAP, JSON.stringify(snapshot(Moves), null, 1));
    console.log(`snapshot gravado: ${Moves.ALL.length} ataques → ${path.relative(ROOT, SNAP)}`);
    return;
  }
  if (args.includes('--snapshot-check')) {
    if (!fs.existsSync(SNAP)) { console.error('sem snapshot; rode --snapshot-update antes'); process.exit(2); }
    const want = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
    const got = JSON.parse(JSON.stringify(snapshot(Moves)));
    const out = [];
    diff(want, got, '', out);
    if (out.length) {
      console.error(`SNAPSHOT DIFERENTE (${out.length} diferenças):`);
      out.slice(0, 40).forEach(l => console.error('  ' + l));
      if (out.length > 40) console.error(`  … +${out.length - 40}`);
      process.exit(1);
    }
    console.log(`snapshot idêntico (${got.count} ataques).`);
    return;
  }

  const rows = collect(Moves);
  const base = baselines(rows);
  const mv = opt('--move');
  if (mv) {
    const r = rows.find(x => x.id === mv);
    if (!r) { console.error('ataque não existe: ' + mv); process.exit(2); }
    printDetail(r, Moves);
    return;
  }
  if (args.includes('--json')) { console.log(JSON.stringify({ base, rows }, null, 1)); return; }
  printTable(rows, base, opt('--type'));
}
main();
