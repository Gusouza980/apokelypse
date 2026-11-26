#!/usr/bin/env node
/**
 * Monta patch notes a partir de js/data/changelog.js + version.json e envia ao Discord.
 * Texto em português (lang-pt.js + lang-updates.js), como o popup Novidades para PT-BR.
 *
 * Por padrão anuncia só itens novos desde o commit anterior (deste deploy), não o bloco
 * inteiro do dia no changelog.
 *
 *   node tools/discord_patch_notes.js --title "Texto curto em PT-BR"
 *   node tools/discord_patch_notes.js --dry-run --title "Texto curto em PT-BR"
 *   node tools/discord_patch_notes.js --since-commit <hash> --title "..."
 *   node tools/discord_patch_notes.js --full-entry --title "..."
 *   node tools/discord_patch_notes.js --date 2026-10-20 --full-entry --title "..."
 *
 * Título do embed: obrigatório (--title ou env DISCORD_PATCH_TITLE). Nunca se infere do changelog.
 *
 * Webhook: .env local (DISCORD_PATCH_WEBHOOK), fora do git.
 * URL do jogo: env DISCORD_GAME_URL ou https://apokelypse.xyz/
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.join(ROOT, '.env'));

const EMBED_COLOR = 0xffcc00; // amarelo Apokelypse
const GAME_URL =
  process.env.DISCORD_GAME_URL || 'https://apokelypse.xyz/';
const GAME_HOST = new URL(GAME_URL).host;
const USERNAME = 'Apokelypse';
const FIELD_ICONS = { new: '🆕', chg: '🔧', fix: '🐛' };
const FIELD_LABELS = {
  new: 'Novidades',
  chg: 'Ajustes',
  fix: 'Correções',
};

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const fullEntry = args.includes('--full-entry');
const dateArg = (() => {
  const i = args.indexOf('--date');
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
})();
const sinceCommitArg = (() => {
  const i = args.indexOf('--since-commit');
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
})();
const titleArg = (() => {
  const i = args.indexOf('--title');
  return i >= 0 && args[i + 1] ? args[i + 1].trim() : (process.env.DISCORD_PATCH_TITLE || '').trim() || null;
})();

function evalChangelogSource(src) {
  const G = {};
  // eslint-disable-next-line no-eval
  eval(src);
  if (!G.CHANGELOG || !G.CHANGELOG.length) throw new Error('G.CHANGELOG vazio ou ausente');
  return G.CHANGELOG;
}

function loadChangelog() {
  const src = fs.readFileSync(path.join(ROOT, 'js/data/changelog.js'), 'utf8');
  return evalChangelogSource(src);
}

function loadChangelogAtCommit(commit) {
  const rel = 'js/data/changelog.js';
  let src;
  try {
    src = execSync(`git show ${commit}:${rel}`, { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    throw new Error(`Não foi possível ler changelog em --since-commit ${commit}: ${err.message || err}`);
  }
  return evalChangelogSource(src);
}

function loadVersion() {
  const p = path.join(ROOT, 'version.json');
  if (!fs.existsSync(p)) return { v: 'dev', at: new Date().toISOString() };
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

/** Carrega G.I18n em pt-BR (Node) para traduzir chaves ES do changelog. */
function loadPtTranslator() {
  global.G = {};
  global.window = global;
  global.document = { documentElement: { lang: 'pt-BR' } };
  global.navigator = { language: 'pt-BR', languages: ['pt-BR'] };
  global.localStorage = { getItem: () => 'pt', setItem: () => {} };
  global.location = { pathname: '/' };
  global.window.confirm = () => true;
  global.window.alert = () => {};
  global.CanvasRenderingContext2D = function C2D() {};
  global.CanvasRenderingContext2D.prototype = {};
  const evalFile = (rel) => {
    // eslint-disable-next-line no-eval
    eval(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  };
  evalFile('js/core/i18n.js');
  evalFile('js/data/lang-pt.js');
  evalFile('js/data/lang-updates.js');
  return (es) => G.I18n.t(String(es || '').trim());
}

let translatePt;

function itemKey(pair) {
  if (!pair) return '';
  return String(Array.isArray(pair) ? pair[0] : pair).trim();
}

function collectItemKeys(changelog) {
  const keys = new Set();
  for (const entry of changelog) {
    for (const kind of ['new', 'chg', 'fix']) {
      const items = entry[kind];
      if (!items) continue;
      for (const p of items) {
        const k = itemKey(p);
        if (k) keys.add(k);
      }
    }
  }
  return keys;
}

/** Itens presentes no changelog atual mas ausentes no commit anterior. */
function diffSinceCommit(changelog, sinceCommit) {
  const oldKeys = collectItemKeys(loadChangelogAtCommit(sinceCommit));
  const out = { new: [], chg: [], fix: [] };
  let title = null;
  let d = null;

  for (const entry of changelog) {
    let entryHadNew = false;
    for (const kind of ['new', 'chg', 'fix']) {
      const items = entry[kind];
      if (!items) continue;
      for (const p of items) {
        const k = itemKey(p);
        if (!k || oldKeys.has(k)) continue;
        out[kind].push(p);
        entryHadNew = true;
      }
    }
    if (entryHadNew && !title) {
      title = entry.title;
      d = entry.d;
    }
  }

  if (!title) title = changelog[0] && changelog[0].title;
  if (!d) d = (changelog[0] && changelog[0].d) || '';

  return { title, d, ...out };
}

function resolveSinceCommit() {
  if (sinceCommitArg) return sinceCommitArg;
  if (fullEntry || dateArg) return null;
  try {
    return execSync('git rev-parse HEAD~1', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

function pickEntry(changelog, version) {
  if (dateArg) {
    const matches = changelog.filter((x) => x.d === dateArg);
    if (!matches.length) throw new Error(`Nenhuma entrada no changelog para --date ${dateArg}`);
    if (matches.length === 1) return matches[0];
    return mergeEntries(matches);
  }
  const day = (version.at || '').slice(0, 10);
  const byDay = changelog.filter((x) => x.d === day);
  if (byDay.length === 1) return byDay[0];
  if (byDay.length > 1) return mergeEntries(byDay);
  return changelog[0];
}

function mergeEntries(entries) {
  const out = {
    d: entries[0].d,
    title: entries[0].title,
    new: [],
    chg: [],
    fix: [],
  };
  for (const e of entries) {
    if (e.new) out.new.push(...e.new);
    if (e.chg) out.chg.push(...e.chg);
    if (e.fix) out.fix.push(...e.fix);
  }
  return out;
}

function resolveEntry(changelog, version) {
  const since = resolveSinceCommit();
  if (since) {
    const diff = diffSinceCommit(changelog, since);
    const hasAny = diff.new.length || diff.chg.length || diff.fix.length;
    if (!hasAny) {
      return { entry: null, since, empty: true };
    }
    return { entry: diff, since, empty: false };
  }
  return { entry: pickEntry(changelog, version), since: null, empty: false };
}

/** Texto exibido em português (traduz a partir da coluna ES do changelog). */
function lineText(pair) {
  if (!pair) return '';
  const es = Array.isArray(pair) ? String(pair[0] || '').trim() : String(pair).trim();
  if (!es) return Array.isArray(pair) ? String(pair[1] || '').trim() : '';
  if (!translatePt) translatePt = loadPtTranslator();
  const pt = translatePt(es);
  if (es.length >= 32 && pt === es) {
    throw new Error(
      'Discord PT-BR: falta tradução de frase inteira em js/data/lang-pt.js (ou lang-updates.js):\n' + es
    );
  }
  return pt;
}

/** Bloqueia embed com espanhol visível (tradução por fragmentos). */
function assertPayloadPtBr(payload) {
  const spanishRe =
    /\b(en una grieta|ya no salen|legendarios ya|tienes un|la mejora de entrenador|los legendarios que|primera vez que completas|probabilidad que en)\b/i;
  const chunks = [];
  for (const embed of payload.embeds || []) {
    chunks.push(embed.title, embed.description);
    for (const f of embed.fields || []) chunks.push(f.name, f.value);
  }
  for (const text of chunks) {
    if (!text) continue;
    if (spanishRe.test(text)) {
      throw new Error(
        'Discord PT-BR: o payload ainda contém espanhol. Adicione traduções completas em lang-pt.js e rode --dry-run de novo.\nTrecho: ' +
          String(text).slice(0, 200)
      );
    }
  }
}

function bullets(items) {
  if (!items || !items.length) return '';
  return items.map((p) => `• ${lineText(p)}`).join('\n');
}

/** Changelog `d` é YYYY-MM-DD; exibição no Discord em dd/mm/YYYY (PT-BR). */
function formatDateBr(isoDay) {
  const s = String(isoDay || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Discord field value max 1024; divide em vários fields se preciso. */
function sectionFields(kind, items) {
  if (!items || !items.length) return [];
  const icon = FIELD_ICONS[kind];
  const label = FIELD_LABELS[kind];
  const text = bullets(items);
  const out = [];
  const max = 1000;
  if (text.length <= max) {
    out.push({ name: `${icon} ${label}`, value: text, inline: false });
    return out;
  }
  let chunk = '';
  let part = 1;
  for (const line of text.split('\n')) {
    const next = chunk ? `${chunk}\n${line}` : line;
    if (next.length > max) {
      if (chunk) {
        out.push({
          name: part === 1 ? `${icon} ${label}` : `${icon} ${label} (${part})`,
          value: chunk,
          inline: false,
        });
        part += 1;
      }
      chunk = line.length > max ? `${line.slice(0, max - 1)}…` : line;
    } else chunk = next;
  }
  if (chunk) {
    out.push({
      name: part === 1 ? `${icon} ${label}` : `${icon} ${label} (${part})`,
      value: chunk,
      inline: false,
    });
  }
  return out;
}

function buildPayload(entry, version, titleShort) {
  if (!translatePt) translatePt = loadPtTranslator();
  const shortV = (version.v || 'dev').slice(0, 8);
  const embedTitle = `Apokelypse · ${titleShort}`;
  const description = [
    `**Versão** \`${shortV}\` · **Data** ${formatDateBr(entry.d)}`,
    '',
    'Já disponível em produção. Abre o jogo para ver tudo no menu **Novidades**.',
    `[Jogar agora](${GAME_URL})`,
  ].join('\n');

  const fields = [
    ...sectionFields('new', entry.new),
    ...sectionFields('chg', entry.chg),
    ...sectionFields('fix', entry.fix),
  ];

  if (!fields.length) throw new Error('Entrada do changelog sem new/chg/fix — nada para anunciar');

  const ts = entry.d ? `${entry.d}T12:00:00.000Z` : version.at;

  return {
    username: USERNAME,
    embeds: [
      {
        title: embedTitle,
        url: GAME_URL,
        color: EMBED_COLOR,
        description,
        fields,
        footer: { text: `Apokelypse · ${GAME_HOST}` },
        timestamp: ts,
      },
    ],
  };
}

function postWebhook(webhookUrl, body) {
  const u = new URL(webhookUrl);
  const data = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve({ status: res.statusCode, raw });
          else reject(new Error(`Discord HTTP ${res.statusCode}: ${raw || res.statusMessage}`));
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function main() {
  const webhook = process.env.DISCORD_PATCH_WEBHOOK || '';
  const changelog = loadChangelog();
  const version = loadVersion();
  const { entry, since, empty } = resolveEntry(changelog, version);

  if (empty) {
    console.error(`ok: nada novo no changelog desde ${since} — Discord não enviado`);
    return;
  }

  if (!titleArg) {
    console.error(
      'Erro: informe o título do embed em português: --title "Texto curto" (ou env DISCORD_PATCH_TITLE). ' +
        'O título não é inferido do changelog — o dono do projeto define a cada deploy.'
    );
    process.exit(1);
  }

  const payload = buildPayload(entry, version, titleArg);
  assertPayloadPtBr(payload);

  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    const mode = since ? `deploy-only desde ${since.slice(0, 7)}` : 'entrada completa';
    console.error(`ok: dry-run (${entry.d}, título "${titleArg}", ${mode})`);
    return;
  }

  if (!webhook) {
    console.error('Erro: defina DISCORD_PATCH_WEBHOOK em .env (arquivo local, fora do git).');
    process.exit(1);
  }

  postWebhook(webhook, payload)
    .then(() => {
      const mode = since ? `desde ${since.slice(0, 7)}` : entry.d;
      console.log(`ok: patch notes enviadas (${mode})`);
    })
    .catch((err) => {
      console.error(err.message || err);
      process.exit(1);
    });
}

main();
