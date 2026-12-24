import { describe, expect, it } from "vitest";
import type { FinalResult } from "../engine/rules";
import { CREST_COLOURS, crestAllowed, SHAPES, SYMBOLS } from "./crest";
import { bestBettor, formation } from "./lineup";
import { potShare } from "./pot";
import { addDays, checkClanName, checkLine, clanLevel, weekOf } from "./rules";
import { housePicks, pickOdds, pickPoints, warBoard, warLock, warSlate, warWeek, WAR_MATCHES } from "./war";

const result = (home: number, away: number, status: FinalResult["status"] = "finished"): FinalResult => ({
  status, ft: { home, away }, ht: { home: 0, away: 0 }, goals: [], appeared: [], corners: 0, cards: 0,
});

describe("weeks", () => {
  it("start on Monday, Spanish time", () => {
    expect(weekOf(Date.UTC(2027, 0, 6, 12))).toBe("2027-01-04");
    // Sunday 23:30 UTC is already Monday in Madrid.
    expect(weekOf(Date.UTC(2027, 0, 3, 23, 30))).toBe("2027-01-04");
    expect(weekOf(Date.UTC(2027, 0, 3, 22, 30))).toBe("2026-12-28");
    // Summer time: Madrid is two hours ahead.
    expect(weekOf(Date.UTC(2027, 6, 4, 22, 30))).toBe("2027-07-05");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("names and levels", () => {
  it("cleans and checks what players type", () => {
    expect(checkClanName("  Los   Galácticos ")).toEqual({ ok: true, value: "Los Galácticos" });
    expect(checkClanName("ab").ok).toBe(false);
    expect(checkClanName("<b>clan</b>").ok).toBe(false);
    expect(checkLine("x".repeat(81), 80).ok).toBe(false);
  });
  it("levels up at the documented XP", () => {
    expect([0, 149, 150, 449, 450, 900].map((x) => clanLevel(x).level)).toEqual([1, 1, 2, 2, 3, 4]);
    expect(clanLevel(200)).toEqual({ level: 2, into: 50, need: 300 });
  });
  it("locks crest parts until the clan's level", () => {
    const look = { shape: SHAPES[0].id, symbol: "crown", colour: CREST_COLOURS[0].id };
    expect(crestAllowed(look, 4)).toBe(false);
    expect(crestAllowed(look, 5)).toBe(true);
    expect(crestAllowed({ ...look, symbol: SYMBOLS[0].id, colour: "neon" }, 9)).toBe(false);
  });
});

describe("formation", () => {
  const p = (style: "winger" | "playmaker" | "defender" | null, n: number) => ({ style, n });
  it("gives the best bettors their natural line and seats everyone once", () => {
    const team = Array.from({ length: 11 }, (_, i) => p("winger", i));
    const lines = formation(team);
    expect(lines.map((l) => l.length)).toEqual([3, 3, 4, 1]);
    expect(lines[0].map((x) => x?.n)).toEqual([0, 1, 2]);
    expect(new Set(lines.flat().map((x) => x?.n)).size).toBe(11);
  });
  it("leaves open places empty and never seats a twelfth player", () => {
    expect(formation([p("defender", 1), p(null, 2)]).flat().filter(Boolean)).toHaveLength(2);
    expect(formation(Array.from({ length: 14 }, (_, i) => p("defender", i))).flat().filter(Boolean)).toHaveLength(11);
  });
});

describe("best bettor", () => {
  const m = (slot: number | null, form: number | null) => ({ slot, form });
  it("has the highest form, also after joining midweek behind the others", () => {
    const top = m(3, 130);
    expect(bestBettor([m(1, 88), m(2, 120), top])).toBe(top);
  });
  it("breaks ties by line-up order", () => {
    const first = m(2, 103);
    expect(bestBettor([m(5, 103), first, m(1, 95)])).toBe(first);
  });
  it("stays empty without form or a line-up", () => {
    expect(bestBettor([m(1, null), m(2, null)])).toBeNull();
    expect(bestBettor([m(null, 150)])).toBeNull();
  });
});

describe("war", () => {
  const week = warWeek(Date.UTC(2026, 11, 23))!;
  const slate = warSlate(week);
  it("finds the next weekend with matches", () => {
    expect(week).toBe("2026-12-28");
    expect(slate).toHaveLength(WAR_MATCHES);
    expect(slate.every((f) => weekOf(f.kickoff) === week)).toBe(true);
    expect(warLock(slate)).toBe(Math.min(...slate.map((f) => f.kickoff)));
  });
  it("scores picks by odds, with a bonus for the exact score", () => {
    const pick = { fixture: "x", pick: "1" as const, odds: 2.35, home: 2, away: 1 };
    expect(pickPoints(pick, undefined)).toBeNull();
    expect(pickPoints(pick, result(3, 0))).toBe(24);
    expect(pickPoints(pick, result(2, 1))).toBe(74);
    expect(pickPoints(pick, result(1, 1))).toBe(0);
    expect(pickPoints(pick, result(2, 1, "abandoned"))).toBe(0);
    expect(pickPoints({ ...pick, odds: 40, home: null, away: null }, result(1, 0))).toBe(100);
    expect(pickPoints({ ...pick, home: null, away: null }, result(1, 0))).toBe(24);
  });
  it("has the House side back favourites", () => {
    const house = housePicks(slate);
    expect(house).toHaveLength(5);
    for (const h of house) expect(h.odds).toBe(Math.min(...Object.values(pickOdds(slate.find((f) => f.id === h.fixture)!)!)));
  });
  it("adds duel bonuses and counts only as many places as the smaller side has", () => {
    const b = warBoard({ points: [50, 20, 90] }, { points: [40, 20] }, 2);
    expect(b.duels.map((d) => d.winner)).toEqual(["a", null]);
    expect([b.a, b.b]).toEqual([95, 60]);
  });
});

describe("pot", () => {
  it("splits everything between the winners by stake", () => {
    const e = [{ pick: "1" as const, stake: 100 }, { pick: "1" as const, stake: 300 }, { pick: "2" as const, stake: 200 }];
    expect(potShare(e, "1", 100)).toBe(150);
    expect(potShare(e, "1", 300)).toBe(450);
    expect(potShare(e, "X", 100)).toBe(0);
  });
});
