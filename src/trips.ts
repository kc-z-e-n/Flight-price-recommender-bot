// Route list, trip parsing/validation and date helpers. Pure functions — no I/O.

export const ORIGIN = "SIN";

export const DESTINATIONS: Record<string, string> = {
  BKK: "Bangkok",
  KUL: "Kuala Lumpur",
  DPS: "Bali",
  TPE: "Taipei",
  NRT: "Tokyo Narita",
  ICN: "Seoul Incheon",
  HKG: "Hong Kong",
  LHR: "London Heathrow",
};

export const MIN_DAYS_AHEAD = 7;
export const MAX_DAYS_AHEAD = 120;

export interface Trip {
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
}

export type ParseResult = { ok: true; trip: Trip } | { ok: false; error: string };

const DAY_MS = 86_400_000;
const SGT_OFFSET_MS = 8 * 3_600_000;

/** Today's date in Singapore time, as YYYY-MM-DD. */
export function todaySgt(now: Date = new Date()): string {
  return new Date(now.getTime() + SGT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * Parse "/check" arguments. Accepts "SIN NRT 2027-03-15" or "NRT 2027-03-15" (origin defaults to SIN).
 */
export function parseTrip(args: string[], today: string): ParseResult {
  const parts = args.map((a) => a.trim().toUpperCase()).filter(Boolean);
  // "NRT 2027-03-15" -> origin defaults to SIN. Only when the 2nd part looks like a date,
  // so "SIN NRT" (date forgotten) gets the usage message rather than a confusing route error.
  if (parts.length === 2 && /\d/.test(parts[1]!)) parts.unshift(ORIGIN);
  if (parts.length !== 3) {
    return { ok: false, error: "Usage: /check SIN NRT 2027-03-15" };
  }
  const [origin, destination, date] = parts as [string, string, string];

  if (origin !== ORIGIN) {
    return { ok: false, error: `Only flights from ${ORIGIN} are supported for now.` };
  }
  if (!(destination in DESTINATIONS)) {
    return { ok: false, error: `${destination} isn't a supported destination yet. Send /help for the list.` };
  }
  if (!isValidIsoDate(date)) {
    return { ok: false, error: "Date must be YYYY-MM-DD, e.g. 2027-03-15." };
  }
  const days = daysBetween(today, date);
  if (days < MIN_DAYS_AHEAD || days > MAX_DAYS_AHEAD) {
    return {
      ok: false,
      error: `Departure must be ${MIN_DAYS_AHEAD}–${MAX_DAYS_AHEAD} days from today (that date is ${days} days away).`,
    };
  }
  return { ok: true, trip: { origin, destination, departureDate: date } };
}
