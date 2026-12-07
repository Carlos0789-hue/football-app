import { describe, expect, it } from "vitest";
import { MARGIN, MAX_WIN } from "./config";
import { cashOutValue, potentialReturn, settleBet, validateBet, type Bet, type Leg } from "./bets";
import { buildMarkets, priceOf, remainingLambda, toLadder, type MatchModel } from "./pricing";
import { settle, type FinalResult, type Rule } from "./rules";

const baseModel = (over: Partial<MatchModel> = {}): MatchModel => ({
  lambdaHome: 1.6,
  lambdaAway: 1.1,
  level: "elite",
  minute: 0,
  score: { home: 0, away: 0 },
  corners: { expected: 10, sofar: 0 },
  cards: { expected: 4.2, sofar: 0 },
  players: [
    { id: "p1", name: "Home Striker", side: "home", goalShare: 0.35 },
    { id: "p2", name: "Away Striker", side: "away", goalShare: 0.3 },
  ],
  ...over,
});

const market = (m: MatchModel, id: string) => buildMarkets(m).find((x) => x.id === id);

const result = (over: Partial<FinalResult> = {}): FinalResult => ({
  status: "finished",
  ft: { home: 2, away: 1 },
  ht: { home: 1, away: 0 },
  goals: [
    { minute: 12, side: "home", playerId: "p1" },
    { minute: 60, side: "away", playerId: "p2" },
    { minute: 80, side: "home", playerId: "p3" },
  ],
  appeared: ["p1", "p2", "p3"],
  corners: 9,
  cards: 4,
  ...over,
});

describe("pricing", () => {
  it("fair 1X2 probabilities sum to 1 and the favourite is shortest", () => {
    const mk = market(baseModel(), "ft-result")!;
    const sum = mk.selections.reduce((a, s) => a + s.prob, 0);
    expect(sum).toBeCloseTo(1, 6);
    const [home, , away] = mk.selections;
    expect(home.odds).toBeLessThan(away.odds);
  });

  it("applies at least the configured margin on every market", () => {
    for (const mk of buildMarkets(baseModel())) {
      if (mk.id === "correct-score" || mk.id.startsWith("scorer")) continue; // not exhaustive sets
      if (mk.id === "double-chance") continue; // overlapping outcomes
      const implied = mk.selections.reduce((a, s) => a + 1 / s.odds, 0);
      const fair = mk.selections.reduce((a, s) => a + s.prob, 0);
      expect(implied).toBeGreaterThanOrEqual(fair * (1 + MARGIN.elite[mk.family]) - 1e-9);
    }
  });

  it("charges more margin on smaller leagues", () => {
    const elite = market(baseModel(), "ft-result")!.selections[0].odds;
    const std = market(baseModel({ level: "standard" }), "ft-result")!.selections[0].odds;
    expect(std).toBeLessThan(elite);
  });

  it("rounds odds down onto a ladder", () => {
    expect(toLadder(1.0049)).toBe(1.01);
    expect(toLadder(2.347)).toBe(2.34);
    expect(toLadder(4.33)).toBe(4.3);
    expect(toLadder(13.9)).toBe(13.5);
    expect(toLadder(999)).toBe(251);
    expect(priceOf(0.5, 0)).toBe(2);
  });

  it("splits expected goals 45/55 between halves", () => {
    expect(remainingLambda(2, 0, "1h")).toBeCloseTo(0.9);
    expect(remainingLambda(2, 0, "2h")).toBeCloseTo(1.1);
    expect(remainingLambda(2, 0, "ft")).toBeCloseTo(2);
    expect(remainingLambda(2, 45, "1h")).toBe(0);
    expect(remainingLambda(2, 90, "ft")).toBe(0);
  });

  it("goes live: a 2-0 lead at 80' makes home a big favourite and closes the first half", () => {
    const live = baseModel({ minute: 80, score: { home: 2, away: 0 }, htScore: { home: 1, away: 0 } });
    const mk = market(live, "ft-result");
    // Home win is now near-certain, so it is hidden; draw and away remain long shots.
    expect(mk?.selections.find((s) => s.label === "Home")).toBeUndefined();
    expect(market(live, "1h-result")).toBeUndefined();
    // Over 0.5 is already won, so the market is gone.
    expect(market(live, "total-ft-0.5")).toBeUndefined();
    // Correct score starts from the current score.
    const cs = market(live, "correct-score")!;
    expect(cs.selections.every((s) => s.rule.kind === "correctScore" && s.rule.home >= 2)).toBe(true);
  });

  it("drops scorers who already scored from anytime and offers first scorer only at 0-0", () => {
    const live = baseModel({ minute: 30, score: { home: 1, away: 0 }, scorers: ["p1"] });
    expect(market(live, "scorer-anytime")?.selections.some((s) => s.label === "Home Striker")).toBeFalsy();
    expect(market(live, "scorer-first")).toBeUndefined();
    expect(market(baseModel(), "scorer-first")).toBeDefined();
  });

  it("long-shot combos lose more in expectation than singles", () => {
    const mk = market(baseModel(), "ft-result")!;
    const ev = (n: number) => {
      const s = mk.selections[0];
      return Math.pow(s.prob * s.odds, n); // expected return per coin staked
    };
    expect(ev(1)).toBeLessThan(1);
    expect(ev(6)).toBeLessThan(ev(1));
    expect(ev(6)).toBeLessThan(0.8);
  });
});

describe("settlement", () => {
  const r = result();
  const cases: [Rule, string][] = [
    [{ kind: "result", period: "ft", pick: "1" }, "won"],
    [{ kind: "result", period: "2h", pick: "X" }, "won"], // 2nd half 1-1
    [{ kind: "doubleChance", pick: "X2" }, "lost"],
    [{ kind: "total", period: "ft", side: "over", line: 2.5 }, "won"],
    [{ kind: "total", period: "ft", side: "over", line: 3 }, "void"],
    [{ kind: "total", period: "ft", team: "away", side: "under", line: 1.5 }, "won"],
    [{ kind: "btts", period: "ft", pick: "yes" }, "won"],
    [{ kind: "handicap", team: "home", line: -1 }, "void"],
    [{ kind: "handicap", team: "away", line: 1.5 }, "won"],
    [{ kind: "correctScore", home: 2, away: 1 }, "won"],
    [{ kind: "scorer", playerId: "p1", type: "first" }, "won"],
    [{ kind: "scorer", playerId: "p2", type: "anytime" }, "won"],
    [{ kind: "scorer", playerId: "p9", type: "anytime" }, "void"], // did not play
    [{ kind: "corners", side: "over", line: 9.5 }, "lost"],
    [{ kind: "cards", side: "over", line: 3.5 }, "won"],
  ];
  it.each(cases)("%j → %s", (rule, verdict) => {
    expect(settle(rule, r)).toBe(verdict);
  });

  it("draw no bet returns the stake on a draw", () => {
    expect(settle({ kind: "drawNoBet", pick: "1" }, result({ ft: { home: 1, away: 1 } }))).toBe("void");
  });

  it("first goalscorer ignores own goals", () => {
    const og = result({
      goals: [
        { minute: 5, side: "home", ownGoal: true },
        { minute: 20, side: "home", playerId: "p1" },
      ],
    });
    expect(settle({ kind: "scorer", playerId: "p1", type: "first" }, og)).toBe("won");
  });

  it("voids everything in an abandoned match", () => {
    expect(settle({ kind: "result", period: "ft", pick: "1" }, result({ status: "abandoned" }))).toBe("void");
  });
});

describe("bets", () => {
  const leg = (over: Partial<Leg> = {}): Leg => ({
    matchId: "m1",
    marketId: "ft-result",
    selectionId: "ft-result:1",
    rule: { kind: "result", period: "ft", pick: "1" },
    odds: 2,
    tier: "top",
    ...over,
  });

  it("validates stakes, duplicates and boosts", () => {
    expect(validateBet({ stake: 5, legs: [leg()] })).toBe("stake_too_low");
    expect(validateBet({ stake: 100, legs: [] })).toBe("no_legs");
    expect(validateBet({ stake: 100, legs: [leg(), leg({ marketId: "btts" })] })).toBe("same_match_conflict");
    expect(validateBet({ stake: 100, legs: [leg()], boosted: true })).toBe("boost_not_allowed");
    expect(validateBet({ stake: 100, legs: [leg({ tier: "big" })], boosted: true })).toBeNull();
    expect(validateBet({ stake: 100, legs: [leg(), leg({ matchId: "m2" })] })).toBeNull();
  });

  it("caps returns by the lowest tier in a combo", () => {
    const bet: Bet = { stake: 1000, legs: [leg({ odds: 10, tier: "big" }), leg({ matchId: "m2", odds: 10, tier: "regular" })] };
    expect(potentialReturn(bet)).toBe(MAX_WIN.regular);
    expect(potentialReturn({ stake: 100, legs: [leg({ odds: 3 })] })).toBe(300);
  });

  it("settles combos: void legs count as 1.00, a lost leg ends the bet", () => {
    const bet: Bet = { stake: 100, legs: [leg({ odds: 2 }), leg({ matchId: "m2", odds: 3, rule: { kind: "drawNoBet", pick: "1" } })] };
    const won = settleBet(bet, { m1: result(), m2: result({ ft: { home: 0, away: 0 }, ht: { home: 0, away: 0 } }) });
    expect(won.result).toEqual({ status: "won", payout: 200 });

    const open = settleBet(bet, { m1: result() });
    expect(open.result.status).toBe("open");

    const lost = settleBet(bet, { m1: result({ ft: { home: 0, away: 1 } }) });
    expect(lost.result).toEqual({ status: "lost", payout: 0 });
  });

  it("cash out pays less than the fair value and nothing once lost", () => {
    const bet: Bet = { stake: 100, legs: [leg({ odds: 2.5 })] };
    const v = cashOutValue(bet, () => 0.6);
    expect(v).toBeLessThan(100 * 2.5 * 0.6);
    expect(v).toBeGreaterThan(0);
    expect(cashOutValue({ ...bet, legs: [leg({ verdict: "lost" })] }, () => 1)).toBe(0);
  });
});
