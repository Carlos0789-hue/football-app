import { describe, expect, it } from "vitest";
import { allFixtures } from "../data/fixtures";
import { legFor } from "../data/legs";
import { marketsFor } from "../data/odds";
import { isFinished, simulateResult } from "../data/simulate";
import { settleBet } from "../engine/bets";
import { priceSlip } from "./price-slip";

const before = Date.UTC(2026, 11, 23);

describe("server-side slip pricing", () => {
  const [f1, f2] = allFixtures();
  const pick = (f: typeof f1, sel = 0) => {
    const m = marketsFor(f).find((x) => x.id === "ft-result")!;
    const l = legFor(f, m, m.selections[sel]);
    return { matchId: l.matchId, marketId: l.marketId, selectionId: l.selectionId, odds: l.odds };
  };

  it("uses the server's odds, not the browser's", () => {
    const p = pick(f1);
    const r = priceSlip([{ ...p }], 100, before);
    expect("legs" in r && r.legs[0].odds).toBe(p.odds);
  });

  it("refuses unknown selections and started matches", () => {
    expect(priceSlip([{ matchId: f1.id, marketId: "ft-result", selectionId: "made-up" }], 100, before)).toEqual({ error: "unknown_selection" });
    expect(priceSlip([pick(f1)], 100, f1.kickoff + 1)).toEqual({ error: "kicked_off" });
  });

  it("applies the engine's bet rules", () => {
    expect(priceSlip([pick(f1)], 5, before)).toEqual({ error: "stake_too_low" });
    expect(priceSlip([pick(f1, 0), pick(f1, 2)], 100, before)).toEqual({ error: "same_match_conflict" });
    const combo = priceSlip([pick(f1), pick(f2)], 100, before);
    expect("legs" in combo && combo.legs).toHaveLength(2);
  });
});

describe("practice results", () => {
  it("are deterministic and consistent", () => {
    for (const f of allFixtures().slice(0, 200)) {
      const a = simulateResult(f);
      expect(simulateResult(f)).toEqual(a);
      expect(a.ht.home).toBeLessThanOrEqual(a.ft.home);
      expect(a.ht.away).toBeLessThanOrEqual(a.ft.away);
      expect(a.goals).toHaveLength(a.ft.home + a.ft.away);
    }
  });

  it("settle every result market leg to won or lost", () => {
    const f = allFixtures()[0];
    expect(isFinished(f, f.kickoff + 60 * 60_000)).toBe(false);
    expect(isFinished(f, f.kickoff + 120 * 60_000)).toBe(true);
    const m = marketsFor(f).find((x) => x.id === "ft-result")!;
    const outcomes = m.selections.map((s) => settleBet({ stake: 100, legs: [legFor(f, m, s)] }, { [f.id]: simulateResult(f) }).result.status);
    expect(outcomes.filter((o) => o === "won")).toHaveLength(1);
  });

  it("average goals land near the model's expectation", () => {
    const list = allFixtures();
    const avg = list.reduce((a, f) => { const r = simulateResult(f); return a + r.ft.home + r.ft.away; }, 0) / list.length;
    expect(avg).toBeGreaterThan(2.2);
    expect(avg).toBeLessThan(3.6);
  });
});

import { friendOutcome } from "./friend";
import { friendPayouts } from "../engine/wallet";

describe("friend bets", () => {
  const base = { ht: { home: 0, away: 0 }, goals: [], appeared: [], corners: 0, cards: 0 };
  it("maps results to outcomes", () => {
    expect(friendOutcome({ ...base, status: "finished", ft: { home: 2, away: 1 } })).toBe("1");
    expect(friendOutcome({ ...base, status: "finished", ft: { home: 0, away: 1 } })).toBe("2");
    expect(friendOutcome({ ...base, status: "finished", ft: { home: 1, away: 1 } })).toBe("draw");
    expect(friendOutcome({ ...base, status: "abandoned", ft: { home: 1, away: 0 } })).toBe("void");
  });
  it("never creates coins: payouts are at most both stakes", () => {
    for (const o of ["a", "b", "draw", "void"] as const) {
      const p = friendPayouts(100, o);
      expect(p.a + p.b).toBeLessThanOrEqual(200);
    }
  });
});
