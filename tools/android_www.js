/* Monta www/ para o Capacitor: o APK serve estes arquivos, não o site ao vivo.
 * Rodar depois de node tools/build.js. Não minifica de novo. */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const WWW = path.join(ROOT, 'www');
const FIREBASE_FILES = [
  'firebase-app-compat.js',
  'firebase-auth-compat.js',
  'firebase-firestore-compat.js',
  'firebase-database-compat.js'
];

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function sdkBase() {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'core', 'db.js'), 'utf8');
  const m = src.match(/const SDK = '([^']+)'/);
  if (!m) fail('Não achei a constante SDK em js/core/db.js.');
  return m[1].replace(/\/?$/, '/');
}

async function downloadFirebase(base) {
  const dir = path.join(WWW, 'vendor', 'firebase');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of FIREBASE_FILES) {
    const url = base + name;
    const res = await fetch(url);
    if (!res.ok) fail('Download falhou (' + res.status + '): ' + url);
    fs.writeFileSync(path.join(dir, name), Buffer.from(await res.arrayBuffer()));
  }
}

async function main() {
  const indexPath = path.join(ROOT, 'index.html');
  const appPath = path.join(ROOT, 'js', 'app.min.js');
  const versionPath = path.join(ROOT, 'version.json');
  if (!fs.existsSync(indexPath)) fail('index.html não existe. Rode node tools/build.js antes.');
  if (!fs.existsSync(appPath)) fail('js/app.min.js não existe. Rode node tools/build.js antes.');
  if (!fs.existsSync(versionPath)) fail('version.json não existe. Rode node tools/build.js antes.');

  fs.rmSync(WWW, { recursive: true, force: true });
  fs.mkdirSync(path.join(WWW, 'js'), { recursive: true });
  fs.copyFileSync(indexPath, path.join(WWW, 'index.html'));
  fs.copyFileSync(versionPath, path.join(WWW, 'version.json'));
  fs.copyFileSync(appPath, path.join(WWW, 'js', 'app.min.js'));
  const fav = path.join(ROOT, 'favicon.ico');
  if (fs.existsSync(fav)) fs.copyFileSync(fav, path.join(WWW, 'favicon.ico'));
  fs.cpSync(path.join(ROOT, 'css'), path.join(WWW, 'css'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'assets'), path.join(WWW, 'assets'), { recursive: true });

  await downloadFirebase(sdkBase());

  const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
  const ver = JSON.parse(fs.readFileSync(path.join(WWW, 'version.json'), 'utf8'));
  const hash = (html.match(/app\.min\.js\?v=([0-9a-f]+)/) || [])[1];
  if (!hash || hash !== ver.v) fail('version.json (' + (ver.v || '') + ') não bate com o ?v= de index.html (' + (hash || '') + ').');
  if (fs.existsSync(path.join(WWW, 'sw.js')) || fs.existsSync(path.join(WWW, 'dev.html'))) {
    fail('www/ não pode conter sw.js nem dev.html.');
  }

  const size = execFileSync('du', ['-sh', WWW], { encoding: 'utf8' }).trim();
  console.log('www/ pronto:', size);
}

main().catch(e => fail(e && e.message ? e.message : String(e)));
