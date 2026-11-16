#!/usr/bin/env node
/**
 * Soma tickets no save na Firestore (conta de serviço).
 *
 *   export GOOGLE_APPLICATION_CREDENTIALS=/caminho/service-account.json
 *   node tools/grant_tickets.js --name Ygfrit --t1 500 --t10 20
 *   node tools/grant_tickets.js --uid FIREBASE_UID --t1 100 --dry-run
 *
 * Busca por --name: save.name (login) ou apodo em profiles/lower.
 */
const admin = require('firebase-admin');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const name = (() => { const i = args.indexOf('--name'); return i >= 0 ? args[i + 1] : ''; })();
const uidArg = (() => { const i = args.indexOf('--uid'); return i >= 0 ? args[i + 1] : ''; })();
const t1 = (() => { const i = args.indexOf('--t1'); return i >= 0 ? Math.max(0, parseInt(args[i + 1], 10) || 0) : 500; })();
const t10 = (() => { const i = args.indexOf('--t10'); return i >= 0 ? Math.max(0, parseInt(args[i + 1], 10) || 0) : 20; })();
const project = (() => {
  const i = args.indexOf('--project');
  return i >= 0 && args[i + 1] ? args[i + 1] : process.env.FIREBASE_PROJECT_ID || 'pokesurvivor-c1c62';
})();

function addTickets(save, d1, d10) {
  const copy = JSON.parse(JSON.stringify(save || {}));
  copy.tickets = Object.assign({ t1: 0, t10: 0 }, copy.tickets);
  copy.tickets.t1 += d1;
  copy.tickets.t10 += d10;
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
  const before = data.save && data.save.tickets;
  const nextSave = addTickets(data.save, t1, t10);
  console.log('uid', uid, 'name', nextSave.name, 'tickets', before, '→', nextSave.tickets);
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
