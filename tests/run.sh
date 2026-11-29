#!/bin/sh
# Lancia la batteria di test: serve l'app in locale e apre il browser automatico.
# Serve Node.js con Playwright (npm i playwright && npx playwright install chromium).
cd "$(dirname "$0")/.." || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
node tests/suite.js "${1:-tests/out}"
