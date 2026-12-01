#!/bin/sh
set -e

echo "[api] Aplicando migraciones…"
npx prisma migrate deploy

if [ "${RUN_SEED:-true}" = "true" ]; then
  echo "[api] Ejecutando la carga inicial (idempotente)…"
  node dist/seed
fi

exec "$@"
