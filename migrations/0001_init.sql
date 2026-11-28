-- Xaerofly D1 schema.
-- Contract between repos:
--   * the daily job in Flight-price-recommender writes one row per (route, departure date) per day
--   * the bot (this repo) only reads the latest row for the flight a user asks about
-- No user data is stored.

CREATE TABLE predictions (
  origin         TEXT NOT NULL,                        -- IATA, e.g. SIN
  destination    TEXT NOT NULL,                        -- IATA, e.g. NRT
  departure_date TEXT NOT NULL,                        -- YYYY-MM-DD
  scored_date    TEXT NOT NULL,                        -- YYYY-MM-DD (SGT) the score was produced
  price          REAL,                                 -- today's cheapest fare
  currency       TEXT,                                 -- e.g. SGD
  action         TEXT NOT NULL CHECK (action IN ('BUY', 'WAIT')),  -- Target 1 classification
  p_drop_dep     REAL,                                 -- Target 1: P(drop >= drop_pct before departure)
  p_drop_k       REAL,                                 -- Target 2: P(drop >= drop_pct within horizon_days)
  drop_pct       REAL NOT NULL DEFAULT 0.05,           -- X in the target definitions
  horizon_days   INTEGER NOT NULL DEFAULT 7,           -- k in Target 2
  model_version  TEXT NOT NULL,                        -- e.g. "baseline-b", "lgbm-2027-01-10"
  PRIMARY KEY (origin, destination, departure_date, scored_date)
);
