// D1 queries. Schema lives in migrations/.

import type { Trip } from "./trips";

/** Row shape of the `predictions` table, written by the daily job in the ML repo. */
export interface PredictionRow {
  origin: string;
  destination: string;
  departure_date: string;
  scored_date: string;
  price: number | null;
  currency: string | null;
  action: "BUY" | "WAIT";
  p_drop_dep: number | null;
  p_drop_k: number | null;
  drop_pct: number;
  horizon_days: number;
  model_version: string;
}

export async function latestPrediction(db: D1Database, trip: Trip): Promise<PredictionRow | null> {
  return db
    .prepare(
      `SELECT * FROM predictions
       WHERE origin = ?1 AND destination = ?2 AND departure_date = ?3
       ORDER BY scored_date DESC LIMIT 1`,
    )
    .bind(trip.origin, trip.destination, trip.departureDate)
    .first<PredictionRow>();
}
