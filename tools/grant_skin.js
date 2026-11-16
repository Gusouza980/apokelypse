#!/usr/bin/env node
/**
 * Desbloqueia uma skin no save Firestore (conta de serviço ou ADC do Firebase CLI).
 * Concede a linha evolutiva inteira (Gastly → Haunter e Gengar).
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=/caminho/service-account.json
 *   node tools/grant_skin.js --name Ygfrit --dex 1 --skin halloween
 *   node tools/grant_skin.js --uid FIREBASE_UID --dex 1 --dry-run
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
const dex = (() => { const i = args.indexOf('--dex'); return i >= 0 ? Math.max(1, parseInt(args[i + 1], 10) || 0) : 1; })();
const skin = (() => { const i = args.indexOf('--skin'); return i >= 0 ? args[i + 1] : 'halloween'; })();
const project = (() => {
  const i = args.indexOf('--project');
  return i >= 0 && args[i + 1] ? args[i + 1] : process.env.FIREBASE_PROJECT_ID || 'pokesurvivor-c1c62';
})();

function loadGameContext() {
  global.G = {};
  for (const rel of ['js/data/evo.js', 'js/data/skins.js']) {
    // eslint-disable-next-line no-eval
    eval(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  }
  if (!G.Skins || !G.Skins.grantLine) throw new Error('Falha ao carregar G.Skins');
  return G;
}

function grantSkin(save, d, id) {
  const copy = JSON.parse(JSON.stringify(save || {}));
  G.Skins.grantLine(copy, d, id);
  copy.updated = Date.now();
  return copy;
}

async function resolveUid(db) {
  if (uidArg) return uidArg;
  if (!name) {
    console.error('Indique --name ApelidoOuLogin ou --uid UID');
    process.exit(1);
  }
  const lower = name.toLowerCase();
  const nr = await db.collection('names').doc(lower).get();
  if (nr.exists && nr.data().uid) return nr.data().uid;
  const prof = await db.collection('profiles').where('lower', '==', lower).limit(1).get();
  if (!prof.empty) return prof.docs[0].id;
  const snap = await db.collection('saves').get();
  for (const doc of snap.docs) {
    const s = doc.data().save;
    if (s && s.name && String(s.name).toLowerCase() === lower) return doc.id;
  }
  return null;
}

async function main() {
  loadGameContext();
  if (!admin.apps || !admin.apps.length) admin.initializeApp({ projectId: project });
  const db = getFirestore();
  const uid = await resolveUid(db);
  if (!uid) {
    console.error('Conta não encontrada para', name || uidArg);
    process.exit(1);
  }
  const ref = db.collection('saves').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) {
    console.error('Sem documento saves/' + uid);
    process.exit(1);
  }
  const data = snap.data();
  const before = data.save && data.save.skins;
  const nextSave = grantSkin(data.save, dex, skin);
  console.log('uid', uid, 'name', nextSave.name, 'dex', dex, 'skin', skin);
  console.log('before', before);
  console.log('after', nextSave.skins);
  if (dryRun) return;
  await ref.update({
    save: nextSave,
    updatedAt: FieldValue.serverTimestamp()
  });
  console.log('ok: gravado');
}

main().catch(e => {
  console.error(e.message || e);
  process.exit(1);
});
