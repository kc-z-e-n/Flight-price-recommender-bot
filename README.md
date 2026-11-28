# Xaerofly — Telegram Bot

Telegram bot for the [Flight Price "Buy Now or Wait" predictor](https://github.com/kc-z-e-n/Flight-price-recommender).
Runs as a **Cloudflare Worker** (TypeScript) that receives Telegram webhooks, backed by **Cloudflare D1**.

## How it fits together
```
Telegram ──webhook──► Worker (this repo) ──► D1: users, watchlist (read/write), predictions (read)
                                               ▲
Daily job (GitHub Actions, ML repo) ───────────┘  reads watchlist, writes predictions, sends alerts
```
- The bot **never runs the model**. It shows the latest row from `predictions`.
  With no prediction yet, it falls back to *Baseline B* (buy ~6 weeks before departure) and says so.
- Replies are returned in the webhook response, so the Worker needs **no bot token** — only the webhook secret.
  (The bot token is needed by the daily alert job and `scripts/set-webhook.sh`.)
- Only Telegram chat IDs are stored — no names or usernames.
- `migrations/` is the D1 schema and the contract with the ML repo.

## Commands
| Command | |
|---|---|
| `/watch SIN NRT 2027-03-15` | Watch a one-way economy flight (origin defaults to SIN; 7–120 days out) |
| `/list` | Watched flights |
| `/check` / `/check 3` | Latest recommendation for all / one watch |
| `/unwatch 3` | Stop watching |
| `/routes`, `/help` | |

## Local development
```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev                       # http://localhost:8787
npm test && npm run typecheck
```
Send a fake update:
```bash
curl -X POST localhost:8787/webhook \
  -H 'X-Telegram-Bot-Api-Secret-Token: local-dev-secret' -H 'content-type: application/json' \
  -d '{"update_id":1,"message":{"chat":{"id":1,"type":"private"},"text":"/watch SIN NRT 2027-03-15"}}'
```

## Deploy
1. **Create the bot:** message [@BotFather](https://t.me/BotFather) → `/newbot` → e.g. `XaeroflyBot`. Keep the token private.
2. **Log in to Cloudflare:** `npx wrangler login`
3. **Create the database** and paste the printed `database_id` into `wrangler.jsonc`:
   ```bash
   npx wrangler d1 create xaerofly
   npm run db:migrate:remote
   ```
4. **Set the webhook secret** (any long random string, e.g. `openssl rand -hex 32`):
   ```bash
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
   ```
5. **Deploy:** `npm run deploy` → prints `https://xaerofly-bot.<subdomain>.workers.dev`
6. **Point Telegram at it** (also registers the command menu):
   ```bash
   read -s TELEGRAM_BOT_TOKEN; read -s TELEGRAM_WEBHOOK_SECRET; export TELEGRAM_BOT_TOKEN TELEGRAM_WEBHOOK_SECRET
   ./scripts/set-webhook.sh https://xaerofly-bot.<subdomain>.workers.dev
   ```
7. Set `TELEGRAM_BOT` in the website's `public/main.js` to the bot username.
