#!/usr/bin/env bash
# Inicia o PostgreSQL local do J.A.R.V.I.S. via Docker Compose.
# Uso: ./scripts/local-db.sh [up|down|status|reset|url]
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker não encontrado. Instale o Docker Desktop ou use um PostgreSQL local (veja o relatório de deploy)." >&2
  exit 1
fi

case "${1:-up}" in
  up)
    docker compose up -d db
    echo "Aguardando o PostgreSQL ficar pronto..."
    for _ in $(seq 1 30); do
      if docker compose exec -T db pg_isready -U jarvis -d jarvis >/dev/null 2>&1; then
        echo "PostgreSQL pronto em 127.0.0.1:5432 (banco: jarvis, usuário: jarvis)."
        exit 0
      fi
      sleep 1
    done
    echo "O PostgreSQL não respondeu a tempo. Veja: docker compose logs db" >&2
    exit 1
    ;;
  down)
    docker compose down
    ;;
  status)
    docker compose ps
    ;;
  reset)
    docker compose down -v
    "$0" up
    ;;
  url)
    echo "postgresql://jarvis:jarvis_local_dev@127.0.0.1:5432/jarvis"
    ;;
  *)
    echo "Uso: $0 [up|down|status|reset|url]" >&2
    exit 1
    ;;
esac
