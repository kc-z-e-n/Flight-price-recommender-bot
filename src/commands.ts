// Command routing: text in, reply text out.

import { addWatch, getWatch, latestPrediction, listActiveWatches, removeWatch, toTrip, upsertUser, MAX_ACTIVE_WATCHES } from "./db";
import { escapeHtml, formatRecommendation, helpText, routesText, tripTitle } from "./format";
import { recommend } from "./recommend";
import { parseTrip, todaySgt } from "./trips";

export interface ParsedCommand {
  name: string;
  args: string[];
}

/** "/watch@XaeroflyBot SIN NRT 2027-03-15" -> { name: "watch", args: [...] }. Null if not a command. */
export function parseCommand(text: string): ParsedCommand | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("/")) return null;
  const [head = "", ...args] = trimmed.split(/\s+/);
  const name = head.slice(1).split("@")[0]!.toLowerCase();
  return name ? { name, args } : null;
}

function parseId(arg: string | undefined): number | null {
  if (!arg) return null;
  const n = Number(arg.replace(/^#/, ""));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function handleText(db: D1Database, chatId: number, text: string, now = new Date()): Promise<string> {
  const today = todaySgt(now);
  const cmd = parseCommand(text);
  if (!cmd) return "Send /help to see what I can do.";

  switch (cmd.name) {
    case "start": {
      const source = cmd.args[0]?.slice(0, 32).replace(/[^\w-]/g, "") || null;
      await upsertUser(db, chatId, source);
      return `👋 Welcome!\n\n${helpText()}`;
    }
    case "help":
      return helpText();

    case "routes":
      return routesText();

    case "watch": {
      const parsed = parseTrip(cmd.args, today);
      if (!parsed.ok) return escapeHtml(parsed.error);
      await upsertUser(db, chatId, null);
      const res = await addWatch(db, chatId, parsed.trip, today);
      if (res.status === "limit") return `You can watch up to ${MAX_ACTIVE_WATCHES} flights. Remove one with /unwatch first.`;
      const title = tripTitle(parsed.trip);
      if (res.status === "exists") return `You're already watching #${res.id} ${title}.`;
      const rec = recommend(parsed.trip, today, await latestPrediction(db, parsed.trip));
      return `👀 Watching #${res.id} ${title}.\nI'll message you when the recommendation changes.\n\n${formatRecommendation(parsed.trip, rec)}`;
    }

    case "list": {
      const watches = await listActiveWatches(db, chatId, today);
      if (!watches.length) return "You're not watching any flights. Try /watch SIN NRT 2027-03-15";
      return ["<b>Your watched flights</b>", ...watches.map((w) => `#${w.id}  ${tripTitle(toTrip(w))}`)].join("\n");
    }

    case "check": {
      const watches = cmd.args.length
        ? await (async () => {
            const id = parseId(cmd.args[0]);
            const w = id ? await getWatch(db, chatId, id) : null;
            return w ? [w] : null;
          })()
        : await listActiveWatches(db, chatId, today);
      if (watches === null) return "I couldn't find that watch. See /list for your IDs.";
      if (!watches.length) return "You're not watching any flights. Try /watch SIN NRT 2027-03-15";
      const blocks = await Promise.all(
        watches.map(async (w) => {
          const trip = toTrip(w);
          return `#${w.id} ${formatRecommendation(trip, recommend(trip, today, await latestPrediction(db, trip)))}`;
        }),
      );
      return blocks.join("\n\n");
    }

    case "unwatch": {
      const id = parseId(cmd.args[0]);
      if (!id) return "Usage: /unwatch 3 (see /list for IDs)";
      return (await removeWatch(db, chatId, id)) ? `Stopped watching #${id}.` : "I couldn't find that watch. See /list for your IDs.";
    }

    default:
      return "I don't know that command. Send /help to see what I can do.";
  }
}
