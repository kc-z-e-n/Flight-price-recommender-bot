-- Xaerofly D1 schema.
-- This file is the contract between repos:
--   * the bot (this repo) writes `users` and `watchlist`, reads `predictions`
--   * the daily job in Flight-price-recommender reads `watchlist`, writes `predictions`,
--     and updates watchlist.last_action / last_alerted_at when it sends an alert.
-- Only Telegram chat IDs are stored — no names or usernames.

CREATE TABLE users (
  chat_id      INTEGER PRIMARY KEY,
  start_source TEXT,                                   -- deep-link source, e.g. "web" from t.me/<bot>?start=web
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE watchlist (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id         INTEGER NOT NULL REFERENCES users(chat_id),
  origin          TEXT NOT NULL,                       -- IATA, e.g. SIN
  destination     TEXT NOT NULL,                       -- IATA, e.g. NRT
  departure_date  TEXT NOT NULL,                       -- YYYY-MM-DD
  active          INTEGER NOT NULL DEFAULT 1,
  last_action     TEXT,                                -- BUY | WAIT, last recommendation sent (set by daily job)
  last_alerted_at TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (chat_id, origin, destination, departure_date)
);
CREATE INDEX idx_watchlist_trip ON watchlist (origin, destination, departure_date) WHERE active = 1;

CREATE TABLE predictions (
  origin         TEXT NOT NULL,
  destination    TEXT NOT NULL,
  departure_date TEXT NOT NULL,
  scored_date    TEXT NOT NULL,                        -- YYYY-MM-DD (SGT) the score was produced
  price          REAL,
  currency       TEXT,
  p_drop_dep     REAL,                                 -- Target 1: P(>= X% drop before departure)
  p_drop_7d      REAL,                                 -- Target 2: P(>= X% drop within 7 days)
  action         TEXT NOT NULL,                        -- BUY | WAIT
  model_version  TEXT NOT NULL,
  PRIMARY KEY (origin, destination, departure_date, scored_date)
);
