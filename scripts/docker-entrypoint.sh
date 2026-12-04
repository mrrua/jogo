#!/bin/sh
set -eu

echo "[jogo] Running database migrations…"
npx prisma migrate deploy

echo "[jogo] Starting server…"
exec node server.js
