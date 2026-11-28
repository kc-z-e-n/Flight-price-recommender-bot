// Turns the latest prediction row (or the baseline rule) into a recommendation. Pure functions.

import { daysBetween, type Trip } from "./trips";

/** Row shape of the `predictions` table, written by the daily job in the ML repo. */
export interface PredictionRow {
  origin: string;
  destination: string;
  departure_date: string;
  scored_date: string;
  price: number | null;
  currency: string | null;
  p_drop_dep: number | null;
  p_drop_7d: number | null;
  action: "BUY" | "WAIT";
  model_version: string;
}

export interface Recommendation {
  action: "BUY" | "WAIT";
  source: "model" | "baseline";
  daysToDeparture: number;
  price?: number | null;
  currency?: string | null;
  pDropDep?: number | null;
  pDrop7d?: number | null;
  scoredDate?: string;
  stale?: boolean;
  modelVersion?: string;
}

/** Baseline B from the project brief: buy at a fixed lead time (~6 weeks before departure). */
export const BASELINE_BUY_DAYS = 42;
/** A prediction older than this is flagged as stale. */
export const STALE_AFTER_DAYS = 2;

export function baselineRecommendation(trip: Trip, today: string): Recommendation {
  const days = daysBetween(today, trip.departureDate);
  return { action: days <= BASELINE_BUY_DAYS ? "BUY" : "WAIT", source: "baseline", daysToDeparture: days };
}

export function recommend(trip: Trip, today: string, latest: PredictionRow | null): Recommendation {
  if (!latest) return baselineRecommendation(trip, today);
  return {
    action: latest.action,
    source: "model",
    daysToDeparture: daysBetween(today, trip.departureDate),
    price: latest.price,
    currency: latest.currency,
    pDropDep: latest.p_drop_dep,
    pDrop7d: latest.p_drop_7d,
    scoredDate: latest.scored_date,
    stale: daysBetween(latest.scored_date, today) > STALE_AFTER_DAYS,
    modelVersion: latest.model_version,
  };
}
