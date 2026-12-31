import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { byRank, checkCup, cupOnSale, cupScore, firstRound, knockoutRounds, PUBLIC_CUPS, PUBLIC_NOTICE, PUBLIC_RULES, roundMatches, roundName, type CupRules } from "./cups";
import { JERSEYS } from "../card/shop";
import type { FinalResult } from "../engine/rules";

const rules: CupRules = { name: "Sunday Cup", format: "knockout", rounds: 3, competition: "all", picks: 5 };
const now = Date.parse("2027-01-01T00:00:00Z");
const r = (home: number, away: number) => ({ ft: { home, away } }) as unknown as FinalResult;

describe("cups", () => {
  it("checks the host's rules", () => {
    expect(checkCup({ ...rules, name: "  Sunday   Cup " })).toEqual({ ok: true, value: "Sunday Cup" });
    expect(checkCup({ ...rules, name: "x" }).ok).toBe(false);
    expect(checkCup({ ...rules, picks: 40 }).ok).toBe(false);
    expect(checkCup({ ...rules, competition: "nope" }).ok).toBe(false);
  });
  it("gives everybody time to pick", () => {
    const m = roundMatches(rules, now)!;
    expect(m).toHaveLength(5);
    expect(m.every((f) => f.kickoff > now + 12 * 3_600_000)).toBe(true);
    expect(roundMatches({ competition: "seriea", picks: 3 }, now)!.every((f) => f.competitionId === "seriea")).toBe(true);
    expect(roundMatches(rules, Date.parse("2030-01-01T00:00:00Z"))).toBeNull();
  });
  it("scores picks and the goals guess", () => {
    expect(cupScore({ a: "1", b: "X" }, 5, { a: r(2, 1), b: r(0, 1) })).toEqual({ score: 1, off: 1 });
  });
  it("names rounds and sorts the table", () => {
    expect([3, 4, 5, 8, 9, 16].map(knockoutRounds)).toEqual([2, 2, 3, 3, 4, 4]);
    expect(roundName("knockout", 3, 3)).toBe("Final");
    expect(roundName("knockout", 1, 4)).toBe("Round of 16");
    expect([{ id: "a", seed: 1, score: 3, off: 4 }, { id: "b", seed: 2, score: 3, off: 2 }, { id: "c", seed: 3, score: 5, off: 9 }].sort(byRank).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("has a public cup on sale at any time until the last one, with its own jersey and pictures", () => {
    for (let t = PUBLIC_CUPS[0].opens; t < PUBLIC_CUPS.at(-1)!.starts; t += 86_400_000) expect(cupOnSale(t)).toBeDefined();
    for (const c of PUBLIC_CUPS) {
      const first = firstRound(c)!;
      expect(first).toHaveLength(5);
      expect(first.every((f) => f.kickoff >= c.starts)).toBe(true);
      // Every later round finds its matches too, two days or more after the one before.
      for (let r = 2, last = Math.max(...first.map((f) => f.kickoff)); r <= PUBLIC_RULES.rounds; r++) {
        const next = roundMatches(PUBLIC_RULES, last + 3 * 3_600_000, PUBLIC_NOTICE)!;
        expect(next).toHaveLength(5);
        expect(Math.min(...next.map((f) => f.kickoff)) - last).toBeGreaterThan(48 * 3_600_000);
        last = Math.max(...next.map((f) => f.kickoff));
      }
      expect(JERSEYS.find((j) => j.id === `cup-${c.id}`)).toMatchObject({ name: c.name, cup: true });
      for (const file of [`cups/${c.id}`, `cups/${c.id}-small`, `jerseys/cup-${c.id}`, `jerseys/cup-${c.id}-small`]) expect(existsSync(`public/${file}.webp`)).toBe(true);
    }
    expect(new Set(PUBLIC_CUPS.map((c) => c.id)).size).toBe(PUBLIC_CUPS.length);
  });
});
