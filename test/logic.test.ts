import { describe, expect, it } from "vitest";
import { parseCommand } from "../src/commands";
import type { PredictionRow } from "../src/db";
import { escapeHtml, formatPrediction, prettyDate } from "../src/format";
import { daysBetween, parseTrip, todaySgt } from "../src/trips";

const TODAY = "2026-11-28";

describe("todaySgt", () => {
  it("rolls over at midnight Singapore time, not UTC", () => {
    expect(todaySgt(new Date("2026-11-28T15:59:00Z"))).toBe("2026-11-28"); // 23:59 SGT
    expect(todaySgt(new Date("2026-11-28T16:00:00Z"))).toBe("2026-11-29"); // 00:00 SGT
  });
});

describe("parseTrip", () => {
  it("accepts origin, destination and date", () => {
    expect(parseTrip(["SIN", "NRT", "2027-03-15"], TODAY)).toEqual({
      ok: true,
      trip: { origin: "SIN", destination: "NRT", departureDate: "2027-03-15" },
    });
  });

  it("defaults origin to SIN and is case-insensitive", () => {
    const r = parseTrip(["nrt", "2027-03-15"], TODAY);
    expect(r.ok && r.trip.origin).toBe("SIN");
  });

  it.each([
    [["SIN", "NRT"], "Usage"],
    [["hello"], "Usage"],
    [["KUL", "NRT", "2027-03-15"], "Only flights from SIN"],
    [["SIN", "JFK", "2027-03-15"], "isn't a supported destination"],
    [["SIN", "NRT", "15/03/2027"], "YYYY-MM-DD"],
    [["SIN", "NRT", "2027-02-30"], "YYYY-MM-DD"],
    [["SIN", "NRT", "2026-12-01"], "7–120 days"], // 3 days away
    [["SIN", "NRT", "2027-04-01"], "7–120 days"], // 124 days away
  ])("rejects %j", (args, msg) => {
    const r = parseTrip(args, TODAY);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain(msg);
  });

  it("accepts the 7 and 120 day boundaries", () => {
    expect(parseTrip(["NRT", "2026-12-05"], TODAY).ok).toBe(true);
    expect(parseTrip(["NRT", "2027-03-28"], TODAY).ok).toBe(true);
    expect(daysBetween(TODAY, "2027-03-28")).toBe(120);
  });
});

describe("parseCommand", () => {
  it("strips the bot mention and splits args", () => {
    expect(parseCommand("/Check@XaeroflyBot  SIN NRT 2027-03-15")).toEqual({
      name: "check",
      args: ["SIN", "NRT", "2027-03-15"],
    });
  });
  it("treats plain text as a check", () => {
    expect(parseCommand("NRT 2027-03-15")).toEqual({ name: "check", args: ["NRT", "2027-03-15"] });
  });
});

describe("formatPrediction", () => {
  const trip = { origin: "SIN", destination: "NRT", departureDate: "2027-03-15" };
  const row: PredictionRow = {
    origin: "SIN",
    destination: "NRT",
    departure_date: "2027-03-15",
    scored_date: TODAY,
    price: 452,
    currency: "SGD",
    action: "WAIT",
    p_drop_dep: 0.62,
    p_drop_k: 0.31,
    drop_pct: 0.05,
    horizon_days: 7,
    model_version: "lgbm-test",
  };

  it("matches the agreed message layout", () => {
    expect(formatPrediction(trip, row, TODAY)).toBe(
      [
        "✈️ <b>SIN → NRT · 15 Mar 2027</b>",
        "Today: <b>S$452</b>",
        "Recommendation: ❌ <b>WAIT</b>",
        "62% chance of a ≥5% drop before departure",
        "31% chance within the next 7 days",
      ].join("\n"),
    );
  });

  it("uses the threshold and horizon from the row", () => {
    const text = formatPrediction(trip, { ...row, drop_pct: 0.1, horizon_days: 14 }, TODAY);
    expect(text).toContain("≥10% drop");
    expect(text).toContain("next 14 days");
  });

  it("omits probabilities that are missing (e.g. baseline rows)", () => {
    const text = formatPrediction(trip, { ...row, p_drop_dep: null, p_drop_k: null, action: "BUY" }, TODAY);
    expect(text).toContain("Recommendation: ✅ <b>BUY</b>");
    expect(text).not.toContain("chance");
  });

  it("flags stale predictions", () => {
    expect(formatPrediction(trip, row, "2026-12-01")).toContain("may be out of date");
    expect(formatPrediction(trip, row, "2026-11-30")).not.toContain("may be out of date");
  });
});

describe("format helpers", () => {
  it("escapes HTML", () => {
    expect(escapeHtml("<b>&")).toBe("&lt;b&gt;&amp;");
  });
  it("formats dates", () => {
    expect(prettyDate("2027-03-15")).toBe("15 Mar 2027");
  });
});
