import { describe, expect, it } from "vitest";
import { parseCommand } from "../src/commands";
import { escapeHtml, formatRecommendation, prettyDate } from "../src/format";
import { baselineRecommendation, recommend, type PredictionRow } from "../src/recommend";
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
    expect(parseCommand("/Watch@XaeroflyBot  SIN NRT 2027-03-15")).toEqual({
      name: "watch",
      args: ["SIN", "NRT", "2027-03-15"],
    });
  });
  it("returns null for plain text", () => {
    expect(parseCommand("hello")).toBeNull();
  });
});

describe("recommend", () => {
  const trip = { origin: "SIN", destination: "NRT", departureDate: "2027-03-15" };

  it("uses the 6-week baseline when there is no prediction", () => {
    expect(baselineRecommendation(trip, TODAY)).toMatchObject({ action: "WAIT", source: "baseline" });
    expect(baselineRecommendation(trip, "2027-02-01")).toMatchObject({ action: "BUY", daysToDeparture: 42 });
  });

  it("uses the latest prediction and flags stale ones", () => {
    const row: PredictionRow = {
      origin: "SIN",
      destination: "NRT",
      departure_date: "2027-03-15",
      scored_date: "2026-11-25",
      price: 452,
      currency: "SGD",
      p_drop_dep: 0.62,
      p_drop_7d: 0.31,
      action: "WAIT",
      model_version: "lgbm-v1",
    };
    const rec = recommend(trip, TODAY, row);
    expect(rec).toMatchObject({ action: "WAIT", source: "model", stale: true });
    expect(recommend(trip, "2026-11-26", row).stale).toBe(false);

    const text = formatRecommendation(trip, rec);
    expect(text).toContain("S$452");
    expect(text).toContain("62% chance");
    expect(text).toContain("31% chance within the next 7 days");
    expect(text).toContain("may be out of date");
  });

  it("explains the baseline in the message", () => {
    expect(formatRecommendation(trip, baselineRecommendation(trip, TODAY))).toContain("rule of thumb");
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
