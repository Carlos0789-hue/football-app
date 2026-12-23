import { describe, expect, it } from "vitest";
import { COMPETITIONS } from "../data/competitions";
import { CAREER_TROPHIES, seasonName } from "./catalog";
import { careerProgress, taskProgress, type BetResult } from "./rules";

const DAY = 86_400_000;
const MONDAY = Date.UTC(2027, 0, 4);
const NOW = Date.UTC(2027, 11, 1);

function bet(over: Partial<BetResult> & { odds?: number; picks?: number } = {}): BetResult {
  const { odds = 2, picks = 1, ...rest } = over;
  const status = rest.status ?? "won";
  return {
    status, stake: 10, payout: status === "won" ? 20 : 0, placedAt: rest.at ?? MONDAY, at: MONDAY,
    legs: Array.from({ length: picks }, (_, i) => ({ matchId: `m${i}`, marketId: "ft-result", competition: "epl", tier: "top", odds })),
    ...rest,
  };
}
const won = (bets: BetResult[], friends: { opponent: string; at: number }[] = [], now = NOW) =>
  Object.entries(careerProgress(bets, friends, now)).filter(([, p]) => p.wonAt !== null).map(([id]) => id);

describe("career trophies", () => {
  it("starts empty", () => expect(won([])).toEqual([]));

  it("gives Opening Goal for the first win, dated to that win", () => {
    const p = careerProgress([bet({ status: "lost" }), bet({ at: MONDAY + DAY }), bet({ at: MONDAY + 2 * DAY })], [], NOW);
    expect(p["opening-goal"].wonAt).toBe(MONDAY + DAY);
  });

  it("does not count void bets or cash outs as wins", () => expect(won([bet({ status: "void" }), bet({ status: "cashed_out", payout: 50 })])).toEqual([]));

  it("needs five in a row for On Fire; a loss restarts, short odds don't count", () => {
    const wins = (n: number, from: number, odds = 2) => Array.from({ length: n }, (_, i) => bet({ at: MONDAY + (from + i) * DAY, odds }));
    expect(won([...wins(4, 0), bet({ status: "lost", at: MONDAY + 4 * DAY }), ...wins(4, 5)])).not.toContain("on-fire");
    expect(won(wins(5, 0, 1.1))).not.toContain("on-fire");
    expect(won(wins(5, 0))).toContain("on-fire");
    expect(careerProgress([...wins(4, 0), bet({ status: "lost", at: MONDAY + 4 * DAY })], [], NOW)["on-fire"].value).toBe(0);
  });

  it("needs four counted picks for Perfect Combo", () => {
    expect(won([bet({ picks: 3 })])).not.toContain("perfect-combo");
    expect(won([bet({ picks: 4 })])).toContain("perfect-combo");
  });

  it("gives Giant Killer only for a single at 5.00 or more", () => {
    expect(won([bet({ odds: 3, picks: 2 })])).not.toContain("giant-killer");
    expect(won([bet({ odds: 4.99 })])).not.toContain("giant-killer");
    expect(won([bet({ odds: 5 })])).toContain("giant-killer");
  });

  it("gives Crystal Ball for an exact score", () =>
    expect(won([bet({ legs: [{ matchId: "a", marketId: "correct-score", competition: "epl", tier: "top", odds: 8 }] })])).toContain("crystal-ball"));

  it("counts each Big Match once", () => {
    const big = (id: string) => bet({ legs: [{ matchId: id, marketId: "btts", competition: "epl", tier: "big", odds: 2 }] });
    expect(careerProgress(Array.from({ length: 12 }, () => big("same")), [], NOW)["big-stage"].value).toBe(1);
    expect(won(Array.from({ length: 10 }, (_, i) => big(`b${i}`)))).toContain("big-stage");
  });

  it("needs every competition for Grand Tour, and its goal matches the list", () => {
    const tour = COMPETITIONS.map((c) => bet({ legs: [{ matchId: c.id, marketId: "btts", competition: c.id, tier: "top", odds: 2 }] }));
    expect(CAREER_TROPHIES.find((t) => t.id === "grand-tour")!.goal).toBe(COMPETITIONS.length);
    expect(won(tour.slice(1))).not.toContain("grand-tour");
    expect(won(tour)).toContain("grand-tour");
  });

  it("gives Clean Sheet only once an unbeaten week is over", () => {
    const week = Array.from({ length: 5 }, (_, i) => bet({ at: MONDAY + i * DAY }));
    expect(won(week, [], MONDAY + 6 * DAY)).not.toContain("clean-sheet");
    expect(won(week, [], MONDAY + 7 * DAY)).toContain("clean-sheet");
    expect(won([...week, bet({ status: "lost", at: MONDAY + 6 * DAY })])).not.toContain("clean-sheet");
  });

  it("needs four profitable weeks in a row for In Form", () => {
    const week = (w: number, status: BetResult["status"] = "won") => Array.from({ length: 3 }, () => bet({ status, at: MONDAY + w * 7 * DAY }));
    expect(won([0, 1, 2, 3].flatMap((w) => week(w)))).toContain("in-form");
    expect(won([0, 1, 3, 4].flatMap((w) => week(w)))).not.toContain("in-form");
    expect(won([...week(0), ...week(1), ...week(2, "lost"), ...week(3), ...week(4)])).not.toContain("in-form");
  });

  it("counts at most three wins a day towards Century", () => {
    expect(careerProgress(Array.from({ length: 30 }, () => bet()), [], NOW).century.value).toBe(3);
    expect(won(Array.from({ length: 100 }, (_, i) => bet({ at: MONDAY + Math.floor(i / 3) * DAY })))).toContain("century");
  });

  it("counts different friends for Derby Boss", () => {
    const beat = (names: string[]) => names.map((opponent, i) => ({ opponent, at: MONDAY + i }));
    expect(won([], beat(["a", "a", "a", "a", "a"]))).toEqual(["bragging-rights"]);
    expect(won([], beat(["a", "b", "c", "d", "e"]))).toContain("derby-boss");
  });
});

it("names seasons and clan weeks", () => {
  expect(seasonName("2027-01")).toBe("January 2027");
  expect(seasonName("2027-W01")).toBe("Week 1, 2027");
});

describe("task trophies", () => {
  const day = (n: number, tasks = 1) => Array.from({ length: tasks }, (_, i) => ({ day: new Date(MONDAY + n * DAY).toISOString().slice(0, 10), at: MONDAY + n * DAY + i }));

  it("needs all three tasks on the same day for Hat-trick", () => {
    expect(taskProgress([...day(0, 2), ...day(1, 1)])["hat-trick"]).toEqual({ value: 2, wonAt: null });
    expect(taskProgress(day(0, 3))["hat-trick"].wonAt).toBe(MONDAY + 2);
  });

  it("counts days for Ever Present and tasks for Taskmaster", () => {
    const month = Array.from({ length: 30 }, (_, i) => day(i * 2, 3)).flat();
    const p = taskProgress(month);
    expect(p["ever-present"].wonAt).toBe(MONDAY + 58 * DAY);
    expect(p.taskmaster).toEqual({ value: 90, wonAt: null });
    expect(taskProgress([...month, ...Array.from({ length: 4 }, (_, i) => day(100 + i, 3)).flat()]).taskmaster.wonAt).not.toBeNull();
  });
});
