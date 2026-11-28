// Message routing: text in, reply text out. The only feature is checking one flight.

import { latestPrediction } from "./db";
import { escapeHtml, formatPrediction, helpText, noDataText } from "./format";
import { parseTrip, todaySgt } from "./trips";

export interface ParsedCommand {
  name: string;
  args: string[];
}

/**
 * "/check@XaeroflyBot SIN NRT 2027-03-15" -> { name: "check", args: [...] }.
 * Plain text ("NRT 2027-03-15") is treated as a check.
 */
export function parseCommand(text: string): ParsedCommand {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  if (!parts[0]?.startsWith("/")) return { name: "check", args: parts };
  const name = parts[0].slice(1).split("@")[0]!.toLowerCase();
  return { name, args: parts.slice(1) };
}

export async function handleText(db: D1Database, text: string, now = new Date()): Promise<string> {
  const today = todaySgt(now);
  const cmd = parseCommand(text);

  switch (cmd.name) {
    case "start":
    case "help":
      return helpText();

    case "check": {
      if (!cmd.args.length) return helpText();
      const parsed = parseTrip(cmd.args, today);
      if (!parsed.ok) return escapeHtml(parsed.error);
      const row = await latestPrediction(db, parsed.trip);
      return row ? formatPrediction(parsed.trip, row, today) : noDataText(parsed.trip);
    }

    default:
      return helpText();
  }
}
