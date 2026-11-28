// Message text (Telegram HTML parse mode). Pure functions.

import type { Recommendation } from "./recommend";
import { DESTINATIONS, MAX_DAYS_AHEAD, MIN_DAYS_AHEAD, ORIGIN, type Trip } from "./trips";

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

const pct = (p: number) => `${Math.round(p * 100)}%`;

function money(price: number, currency: string | null | undefined): string {
  const prefix = !currency || currency === "SGD" ? "S$" : `${currency} `;
  return `${prefix}${Math.round(price)}`;
}

export function formatRecommendation(trip: Trip, rec: Recommendation): string {
  const lines = [`<b>✈️ ${tripTitle(trip)}</b>`];
  if (rec.source === "model") {
    if (rec.price != null) lines.push(`Today: <b>${money(rec.price, rec.currency)}</b>`);
    lines.push(`Recommendation: <b>${rec.action}</b>`);
    if (rec.pDropDep != null) lines.push(`${pct(rec.pDropDep)} chance of a meaningful drop before departure`);
    if (rec.pDrop7d != null) lines.push(`${pct(rec.pDrop7d)} chance within the next 7 days`);
    if (rec.stale && rec.scoredDate) lines.push(`<i>⚠️ Last checked ${prettyDate(rec.scoredDate)} — data may be out of date.</i>`);
  } else {
    lines.push(`Recommendation: <b>${rec.action}</b>`);
    lines.push(
      `<i>No fare data for this trip yet, so this uses a rule of thumb: buy about 6 weeks before departure (${rec.daysToDeparture} days to go).</i>`,
    );
  }
  return lines.join("\n");
}

export function helpText(): string {
  return [
    "<b>Xaerofly</b> tells you whether to book your flight now or wait for a lower fare.",
    "",
    "/watch SIN NRT 2027-03-15 — watch a one-way economy flight",
    "/list — your watched flights",
    "/check — latest recommendation for each",
    "/check 3 — recommendation for watch #3",
    "/unwatch 3 — stop watching #3",
    "/routes — supported routes",
    "",
    `Departures must be ${MIN_DAYS_AHEAD}–${MAX_DAYS_AHEAD} days away. I check fares daily and message you when the call changes.`,
  ].join("\n");
}

export function routesText(): string {
  const rows = Object.entries(DESTINATIONS).map(([code, name]) => `${ORIGIN} → ${code}  ${name}`);
  return ["<b>Supported routes</b>", "<pre>", ...rows, "</pre>"].join("\n");
}
