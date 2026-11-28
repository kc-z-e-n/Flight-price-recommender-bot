# Flight Price Recommender — Telegram Bot

Telegram bot for the [Flight Price "Buy Now or Wait" predictor](https://github.com/kc-z-e-n/Flight-price-recommender).

Runs as a **Cloudflare Worker** (TypeScript) receiving Telegram webhooks.

## Responsibilities
- Commands: `/watch`, `/check`, `/list`, `/unwatch`
- Reads the `predictions` table and reads/writes the `watchlist` table in **Cloudflare D1**
- Does **not** run the model — predictions are written to D1 by the daily job in the ML repo

## Secrets
Bot token and webhook secret are stored as Worker secrets (`wrangler secret put`), never in code.
