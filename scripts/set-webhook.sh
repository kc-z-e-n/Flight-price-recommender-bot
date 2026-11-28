#!/usr/bin/env bash
# Point Telegram at the deployed Worker.
# Usage: TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... ./scripts/set-webhook.sh https://xaerofly-bot.<subdomain>.workers.dev
# Reads secrets from the environment so they never appear in shell history or this repo.
set -euo pipefail
: "${TELEGRAM_BOT_TOKEN:?set TELEGRAM_BOT_TOKEN}"
: "${TELEGRAM_WEBHOOK_SECRET:?set TELEGRAM_WEBHOOK_SECRET}"
WORKER_URL="${1:?usage: $0 <worker-url>}"

curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  --data-urlencode "url=${WORKER_URL%/}/webhook" \
  --data-urlencode "secret_token=${TELEGRAM_WEBHOOK_SECRET}" \
  --data-urlencode 'allowed_updates=["message"]' \
  --data-urlencode "drop_pending_updates=true"
echo
curl -sS "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setMyCommands" \
  -H 'content-type: application/json' \
  -d '{"commands":[
    {"command":"check","description":"Buy now or wait? /check SIN NRT 2027-03-15"},
    {"command":"help","description":"How to use the bot"}]}'
echo
