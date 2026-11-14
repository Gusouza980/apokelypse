#!/usr/bin/env node
/**
 * Corrige saves na Firestore: quem tem uma skin em uma forma ganha nas demais
 * da mesma linha evolutiva (ex.: Gastly de Halloween → Haunter e Gengar).
 *
 * Pré-requisitos:
 *   npm install firebase-admin
 *   export GOOGLE_APPLICATION_CREDENTIALS=/caminho/service-account.json
 *
 * Uso:
 *   node tools/backfill_skin_family.js --dry-run --project pokesurvivor-c1c62
 *   node tools/backfill_skin_family.js --project pokesurvivor-c1c62
 *   node tools/backfill_skin_family.js --dry-run --limit 10 --project pokesurvivor-c1c62
 *
 * Nunca commitar o JSON da conta de serviço.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const projectArg = (() => {
  const i = args.indexOf('--project');
  return i >= 0 && args[i + 1] ? args[i + 1] : process.env.FIREBASE_PROJECT_ID || 'pokesurvivor-c1c62';
})();
const limitArg = (() => {
  const i = args.indexOf('--limit');
  return i >= 0 && args[i + 1] ? Math.max(1, parseInt(args[i + 1], 10) || 0) : 0;
})();

function loadGameContext() {
  global.G = {};
  const files = [
    'js/data/evo.js',
    'js/data/skins.js',
  ];
  for (const rel of files) {
    // eslint-disable-next-line no-eval
    eval(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  }
  if (!G.Skins || !G.Skins.backfillSave || !G.Evo) throw new Error('Falha ao carregar G.Skins / G.Evo');
  return G;
}

function skinKeys(save) {
  if (!save || !save.skins || typeof save.skins !== 'object') return '';
  const parts = [];
  for (const d of Object.keys(save.skins).sort((a, b) => (+a) - (+b))) {
    const bag = save.skins[d];
    if (!bag || typeof bag !== 'object') continue;
    for (const id of Object.keys(bag).sort()) parts.push(d + ':' + id);
  }
  return parts.join(',');
}

function patchSave(save) {
  const before = skinKeys(save);
  G.Skins.backfillSave(save);
  const after = skinKeys(save);
  return { changed: before !== after, added: countAdded(before, after) };
}

function countAdded(before, after) {
  if (before === after) return 0;
  const b = new Set(before ? before.split(',') : []);
  const a = new Set(after ? after.split(',') : []);
  let n = 0;
  for (const k of a) if (!b.has(k)) n++;
  return n;
}

async function main() {
  loadGameContext();
  let admin;
  try {
    admin = require('firebase-admin');
  } catch (e) {
    console.error('Instale firebase-admin: npm install firebase-admin');
    process.exit(1);
  }
  if (!admin.apps.length) {
    admin.initializeApp({ projectId: projectArg });
  }
  const db = admin.firestore();
  const col = db.collection('saves');

  let scanned = 0;
  let touched = 0;
  let formsAdded = 0;
  const batchSize = 400;
  let batch = db.batch();
  let batchCount = 0;

  async function flushBatch() {
    if (batchCount === 0 || dryRun) return;
    await batch.commit();
    batch = db.batch();
    batchCount = 0;
  }

  const snap = await col.get();
  for (const doc of snap.docs) {
    if (limitArg && scanned >= limitArg) break;
    scanned++;
    const data = doc.data();
    const save = data && data.save;
    if (!save || typeof save !== 'object') continue;
    const copy = JSON.parse(JSON.stringify(save));
    const { changed, added } = patchSave(copy);
    if (!changed) continue;
    touched++;
    formsAdded += added;
    console.log(`${doc.id}: +${added} skin(s) ${skinKeys(copy)}`);
    if (dryRun) continue;
    copy.updated = Date.now();
    batch.update(doc.ref, {
      save: copy,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    batchCount++;
    if (batchCount >= batchSize) await flushBatch();
  }
  await flushBatch();

  console.log('');
  console.log(dryRun ? '[dry-run] ' : '', `Projeto ${projectArg}`);
  console.log(`Documentos lidos: ${scanned}`);
  console.log(`Saves alterados: ${touched}`);
  console.log(`Entradas de skin adicionadas (total): ${formsAdded}`);
  if (dryRun && touched) console.log('Rode sem --dry-run para gravar.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
