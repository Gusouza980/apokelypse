#!/usr/bin/env node
/**
 * Adiciona um Pokémon à coleção (Firestore). Lendários exigem from rift ou hard.
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=...
 *   node tools/grant_pokemon.js --name Ygfrit --dex 487
 *   node tools/grant_pokemon.js --name Ygfrit --dex 487 --from rift --dry-run
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const name = (() => { const i = args.indexOf('--name'); return i >= 0 ? args[i + 1] : ''; })();
const uidArg = (() => { const i = args.indexOf('--uid'); return i >= 0 ? args[i + 1] : ''; })();
const dex = (() => { const i = args.indexOf('--dex'); return i >= 0 ? Math.max(1, parseInt(args[i + 1], 10) || 0) : 0; })();
const fromArg = (() => { const i = args.indexOf('--from'); return i >= 0 ? args[i + 1] : ''; })();
const project = (() => {
  const i = args.indexOf('--project');
  return i >= 0 && args[i + 1] ? args[i + 1] : process.env.FIREBASE_PROJECT_ID || 'pokesurvivor-c1c62';
})();

const NEUTRAL_IV = { hp: 14, atk: 14, spd: 14, def: 14, spa: 14, sdf: 14 };

function loadDex() {
  global.G = {};
  // eslint-disable-next-line no-eval
  eval(fs.readFileSync(path.join(ROOT, 'js/data/pokedex.js'), 'utf8'));
  if (!G.DEX_BY) throw new Error('Falha ao carregar pokedex');
}

function pickFrom(d) {
  if (fromArg) return fromArg;
  const p = G.DEX_BY[d];
  if (p && p.leg) return 'rift';
  return 'gacha';
}

function grantOwned(save, d, from) {
  const copy = JSON.parse(JSON.stringify(save || {}));
  copy.owned = copy.owned || {};
  const now = Date.now();
  if (!copy.owned[d]) {
    copy.owned[d] = { at: now, from, iv: { ...NEUTRAL_IV } };
  } else {
    copy.owned[d].from = from;
    if (!copy.owned[d].iv) copy.owned[d].iv = { ...NEUTRAL_IV };
  }
  copy.updated = now;
  return copy;
}

async function resolveUid(db) {
  if (uidArg) return uidArg;
  if (!name) {
    console.error('Indique --name ou --uid');
    process.exit(1);
  }
  const lower = name.toLowerCase();
  const nr = await db.collection('names').doc(lower).get();
  if (nr.exists && nr.data().uid) return nr.data().uid;
  const prof = await db.collection('profiles').where('lower', '==', lower).limit(1).get();
  if (!prof.empty) return prof.docs[0].id;
  return null;
}

async function main() {
  if (!dex) {
    console.error('Indique --dex');
    process.exit(1);
  }
  loadDex();
  const from = pickFrom(dex);
  const p = G.DEX_BY[dex];
  if (p && p.leg && from !== 'rift' && from !== 'hard') {
    console.error('Lendário: use --from rift ou --from hard (padrão rift).');
    process.exit(1);
  }
  if (!admin.apps || !admin.apps.length) admin.initializeApp({ projectId: project });
  const db = getFirestore();
  const uid = await resolveUid(db);
  if (!uid) {
    console.error('Conta não encontrada:', name || uidArg);
    process.exit(1);
  }
  const ref = db.collection('saves').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) {
    console.error('Sem saves/' + uid);
    process.exit(1);
  }
  const data = snap.data();
  const nextSave = grantOwned(data.save, dex, from);
  console.log('uid', uid, 'dex', dex, 'from', from);
  console.log('owned', data.save && data.save.owned && data.save.owned[dex], '→', nextSave.owned[dex]);
  if (dryRun) return;
  await ref.update({ save: nextSave, updatedAt: FieldValue.serverTimestamp() });
  console.log('ok: gravado');
}

main().catch(e => {
  console.error(e.message || e);
  process.exit(1);
});