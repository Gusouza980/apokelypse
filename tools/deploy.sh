#!/usr/bin/env bash
# Build de produção + webhook EasyPanel. Git commit/push: ver .cursor/skills/pokesurvivor-deploy/SKILL.md
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
fi
DEPLOY_URL="${EASYPANEL_DEPLOY_URL:-}"
HOOK_ONLY=0
DISCORD=0
for arg in "$@"; do
  case "$arg" in
    --hook-only) HOOK_ONLY=1 ;;
    --discord) DISCORD=1 ;;
    -h|--help)
      echo "Uso: bash tools/deploy.sh [--hook-only] [--discord]"
      echo "  (padrão) node build + export + SEO + POST EasyPanel"
      echo "  --hook-only  só dispara o webhook (build já feito)"
      echo "  --discord    após webhook OK, envia patch notes (exige DISCORD_PATCH_TITLE ou --title manual)"
      exit 0
      ;;
  esac
done

if [[ "$HOOK_ONLY" -eq 0 ]]; then
  node tools/build.js
  node tools/export_data.js
  python3 tools/make_seo_pages.py
  if [[ -f version.json ]]; then
    echo "ok: version.json $(cat version.json | tr -d '\n')"
  fi
fi

html_v=$(grep -oE 'app\.min\.js\?v=[0-9a-f]+' index.html | head -1 | sed 's/.*v=//')
json_v=$(node -p "require('./version.json').v")
en_v=$(grep -oE 'app\.min\.js\?v=[0-9a-f]+' en/index.html | head -1 | sed 's/.*v=//')
if [[ -z "$html_v" || -z "$json_v" || "$html_v" != "$json_v" || "$en_v" != "$json_v" ]]; then
  echo "erro: hashes dessincronizados (index=$html_v en=$en_v version.json=$json_v) — o updater entra em loop"
  exit 1
fi

if [[ -z "$DEPLOY_URL" ]]; then
  echo "erro: defina EASYPANEL_DEPLOY_URL em .env (arquivo local, fora do git)"
  exit 1
fi

echo "Disparando deploy EasyPanel…"
curl -sf -X POST "$DEPLOY_URL"
echo ""
echo "ok: webhook deploy"

if [[ "$DISCORD" -eq 1 ]]; then
  echo "Enviando patch notes ao Discord (só delta desde HEAD~1)…"
  if [[ -z "${DISCORD_PATCH_TITLE:-}" ]]; then
    echo "Erro: defina DISCORD_PATCH_TITLE=\"Título curto PT-BR\" antes de --discord (título não vem do changelog)."
    exit 1
  fi
  node "$ROOT/tools/discord_patch_notes.js" --title "$DISCORD_PATCH_TITLE"
fi
