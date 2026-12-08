#!/usr/bin/env bash
# Smoke test de um serviço Render depois do deploy.
# Uso: scripts/render-smoke-test.sh https://servico.onrender.com [tentativas]
# Variáveis: SPA_PATH (padrão /chat), TIMEOUT_S (padrão 90), HEALTH_PATH (padrão /api/healthz)
set -euo pipefail

BASE_URL="${1:-}"
ATTEMPTS_LIMIT="${2:-0}"
BASE_URL="${BASE_URL%/}"
SPA_PATH="${SPA_PATH:-/chat}"
HEALTH_PATH="${HEALTH_PATH:-/api/healthz}"
TIMEOUT_S="${TIMEOUT_S:-90}"

if [ -z "$BASE_URL" ]; then
  printf 'Uso: %s https://servico.onrender.com\n' "$0" >&2
  exit 2
fi

deadline=$(( $(date +%s) + TIMEOUT_S ))
attempt=0
status=""
body=""

# Uma instância Free acorda em cerca de um minuto; por isso o retry é a regra.
while :; do
  attempt=$((attempt + 1))
  response="$(curl -sS --max-time 10 -w '\n%{http_code}' "$BASE_URL$HEALTH_PATH" 2>/dev/null || true)"
  status="$(printf '%s' "$response" | tail -n1)"
  body="$(printf '%s' "$response" | sed '$d')"

  if [ "$status" = "200" ]; then
    break
  fi
  if [ "$(date +%s)" -ge "$deadline" ]; then
    printf 'FAIL health check: HTTP %s após %s tentativas\n' "${status:-sem resposta}" "$attempt" >&2
    printf '%s\n' "$body" >&2
    exit 1
  fi
  if [ "$ATTEMPTS_LIMIT" -gt 0 ] && [ "$attempt" -ge "$ATTEMPTS_LIMIT" ]; then
    printf 'FAIL health check: HTTP %s após %s tentativas\n' "${status:-sem resposta}" "$attempt" >&2
    exit 1
  fi
  sleep 5
done

printf 'OK   health check 200 (%s tentativas)\n' "$attempt"

if ! printf '%s' "$body" | grep -q '"database"[[:space:]]*:[[:space:]]*"up"'; then
  printf 'FAIL health check não confirma database=up: %s\n' "$body" >&2
  exit 1
fi
printf 'OK   PostgreSQL acessível\n'

root_type="$(curl -sS --max-time 15 -o /dev/null -w '%{content_type}' "$BASE_URL/" || true)"
case "$root_type" in
  text/html*) printf 'OK   raiz serve HTML\n' ;;
  *) printf 'FAIL raiz devolveu %s\n' "${root_type:-nada}" >&2; exit 1 ;;
esac

spa_status="$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' "$BASE_URL$SPA_PATH" || true)"
if [ "$spa_status" = "200" ]; then
  printf 'OK   rota SPA %s responde 200\n' "$SPA_PATH"
else
  printf 'FAIL rota SPA %s respondeu %s\n' "$SPA_PATH" "${spa_status:-nada}" >&2
  exit 1
fi

printf 'Smoke test concluído com sucesso em %s\n' "$BASE_URL"
