import { describe, expect, it } from "vitest";
import type { FinalResult } from "@/lib/engine/rules";
import { currentSlate, leagueFor, outcomeOf, scorePicks, slateKey } from "./duels";

const r = (home: number, away: number) => ({ ft: { home, away } }) as unknown as FinalResult;

describe("ranked duels", () => {
  it("offers five upcoming top matches", () => {
    const now = Date.parse("2027-01-01T00:00:00Z");
    const s = currentSlate(now);
    expect(s).toHaveLength(5);
    expect(s.every((f) => f.kickoff > now && f.tier !== "regular")).toBe(true);
    expect(slateKey(s).split(",")).toHaveLength(5);
  });
  it("scores 1X2 picks", () => {
    expect(outcomeOf(r(2, 1))).toBe("1");
    expect(outcomeOf(r(0, 0))).toBe("X");
    expect(outcomeOf(r(0, 3))).toBe("2");
    expect(scorePicks({ a: "1", b: "X", c: "2" }, { a: r(1, 0), b: r(1, 1), c: r(2, 0) })).toBe(2);
    expect(scorePicks({ a: "1" }, {})).toBe(0);
  });
  it("places ratings in leagues", () => {
    expect(leagueFor(0).name).toBe("Bronze");
    expect(leagueFor(199).name).toBe("Bronze");
    expect(leagueFor(200).name).toBe("Silver");
    expect(leagueFor(2500)).toMatchObject({ name: "Champion", next: null });
  });
});
