// Message text (Telegram HTML parse mode). Pure functions.

import type { PredictionRow } from "./db";
import { DESTINATIONS, MAX_DAYS_AHEAD, MIN_DAYS_AHEAD, ORIGIN, daysBetween, type Trip } from "./trips";

/** A prediction older than this many days is flagged as possibly out of date. */
export const STALE_AFTER_DAYS = 2;

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function prettyDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function tripTitle(t: Trip): string {
  return `${t.origin} → ${t.destination} · ${prettyDate(t.departureDate)}`;
}

/** Answers "should I buy now?": tick = buy now, cross = wait. */
export const ACTION_EMOJI = { BUY: "✅", WAIT: "❌" } as const;

const pct = (p: number) => `${Math.round(p * 100)}%`;

function money(price: number, currency: string | null): string {
  const prefix = !currency || currency === "SGD" ? "S$" : `${currency} `;
  return `${prefix}${Math.round(price)}`;
}

/**
 * ✈️ SIN → NRT · 15 Mar 2027
 * Today: S$452
 * Recommendation: ❌ WAIT
 * 62% chance of a ≥5% drop before departure
 * 31% chance within the next 7 days
 */
export function formatPrediction(trip: Trip, row: PredictionRow, today: string): string {
  const lines = [`✈️ <b>${tripTitle(trip)}</b>`];
  if (row.price != null) lines.push(`Today: <b>${money(row.price, row.currency)}</b>`);
  lines.push(`Recommendation: ${ACTION_EMOJI[row.action]} <b>${row.action}</b>`);
  if (row.p_drop_dep != null) lines.push(`${pct(row.p_drop_dep)} chance of a ≥${pct(row.drop_pct)} drop before departure`);
  if (row.p_drop_k != null) lines.push(`${pct(row.p_drop_k)} chance within the next ${row.horizon_days} days`);
  if (daysBetween(row.scored_date, today) > STALE_AFTER_DAYS) {
    lines.push(`<i>⚠️ Last checked ${prettyDate(row.scored_date)} — may be out of date.</i>`);
  }
  return lines.join("\n");
}

export function noDataText(trip: Trip): string {
  return `✈️ <b>${tripTitle(trip)}</b>\nNo fare data for this flight yet — try again tomorrow.`;
}

export function helpText(): string {
  const routes = Object.keys(DESTINATIONS).join(", ");
  return [
    "<b>Xaerofly</b> — should you book now, or wait for a lower fare?",
    "",
    "Send a flight like:",
    "<code>/check SIN NRT 2027-03-15</code>",
    "or just <code>NRT 2027-03-15</code>",
    "",
    `From ${ORIGIN} to: ${routes}`,
    `One-way economy, departing ${MIN_DAYS_AHEAD}–${MAX_DAYS_AHEAD} days from today.`,
  ].join("\n");
}
