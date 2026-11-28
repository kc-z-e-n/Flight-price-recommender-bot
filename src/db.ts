// D1 queries. Schema lives in migrations/.

import type { PredictionRow } from "./recommend";
import type { Trip } from "./trips";

export interface WatchRow {
  id: number;
  origin: string;
  destination: string;
  departure_date: string;
}

export const MAX_ACTIVE_WATCHES = 10;

export const toTrip = (w: WatchRow): Trip => ({
  origin: w.origin,
  destination: w.destination,
  departureDate: w.departure_date,
});

export async function upsertUser(db: D1Database, chatId: number, startSource: string | null): Promise<void> {
  // Keep the first source we saw for this user.
  await db
    .prepare("INSERT INTO users (chat_id, start_source) VALUES (?1, ?2) ON CONFLICT(chat_id) DO NOTHING")
    .bind(chatId, startSource)
    .run();
}

export async function listActiveWatches(db: D1Database, chatId: number, today: string): Promise<WatchRow[]> {
  const { results } = await db
    .prepare(
      `SELECT id, origin, destination, departure_date FROM watchlist
       WHERE chat_id = ?1 AND active = 1 AND departure_date >= ?2
       ORDER BY departure_date, id`,
    )
    .bind(chatId, today)
    .all<WatchRow>();
  return results;
}

export type AddWatchResult = { status: "added" | "exists" | "limit"; id?: number };

export async function addWatch(db: D1Database, chatId: number, trip: Trip, today: string): Promise<AddWatchResult> {
  const existing = await db
    .prepare(
      `SELECT id, active FROM watchlist
       WHERE chat_id = ?1 AND origin = ?2 AND destination = ?3 AND departure_date = ?4`,
    )
    .bind(chatId, trip.origin, trip.destination, trip.departureDate)
    .first<{ id: number; active: number }>();
  if (existing?.active) return { status: "exists", id: existing.id };

  const active = await listActiveWatches(db, chatId, today);
  if (active.length >= MAX_ACTIVE_WATCHES) return { status: "limit" };

  if (existing) {
    await db
      .prepare("UPDATE watchlist SET active = 1, last_action = NULL, last_alerted_at = NULL WHERE id = ?1")
      .bind(existing.id)
      .run();
    return { status: "added", id: existing.id };
  }
  const row = await db
    .prepare(
      "INSERT INTO watchlist (chat_id, origin, destination, departure_date) VALUES (?1, ?2, ?3, ?4) RETURNING id",
    )
    .bind(chatId, trip.origin, trip.destination, trip.departureDate)
    .first<{ id: number }>();
  return { status: "added", id: row?.id };
}

/** Returns true if a watch belonging to this chat was deactivated. */
export async function removeWatch(db: D1Database, chatId: number, id: number): Promise<boolean> {
  const res = await db
    .prepare("UPDATE watchlist SET active = 0 WHERE id = ?1 AND chat_id = ?2 AND active = 1")
    .bind(id, chatId)
    .run();
  return res.meta.changes > 0;
}

export async function getWatch(db: D1Database, chatId: number, id: number): Promise<WatchRow | null> {
  return db
    .prepare(
      "SELECT id, origin, destination, departure_date FROM watchlist WHERE id = ?1 AND chat_id = ?2 AND active = 1",
    )
    .bind(id, chatId)
    .first<WatchRow>();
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
