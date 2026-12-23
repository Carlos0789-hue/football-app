import { describe, expect, it } from "vitest";
import { levelFor, levelReward, xpForLevel } from "./levels";
import { dailyTasks, TASKS, type TaskContext } from "./tasks";

describe("levels", () => {
  it("starts each level at 50·L·(L−1) XP", () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toEqual({ level: 2, into: 0, need: 200 });
    expect(levelFor(299).level).toBe(2);
    expect(levelFor(300).level).toBe(3);
    for (let l = 1; l < 100; l++) {
      expect(levelFor(xpForLevel(l)).level).toBe(l);
      expect(levelFor(xpForLevel(l + 1) - 1).level).toBe(l);
    }
  });
  it("caps at level 100", () => {
    expect(levelFor(10_000_000).level).toBe(100);
    expect(levelFor(10_000_000).need).toBe(0);
  });
  it("pays from level 2", () => {
    expect(levelReward(1)).toBe(0);
    expect(levelReward(2)).toBe(70);
  });
});

describe("daily tasks", () => {
  it("gives three different tasks, the same for everyone on a day", () => {
    const a = dailyTasks("2027-01-09");
    expect(a).toHaveLength(3);
    expect(new Set(a.map((t) => t.id)).size).toBe(3);
    expect(dailyTasks("2027-01-09").map((t) => t.id)).toEqual(a.map((t) => t.id));
    expect(a[0].id).toBe("place_two");
  });
  it("varies over a week", () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 7; d++) dailyTasks(`2027-01-0${d}`).forEach((t) => seen.add(t.id));
    expect(seen.size).toBeGreaterThan(4);
  });
  it("stays inside the database caps", () => {
    for (const t of TASKS) {
      expect(t.coins).toBeLessThanOrEqual(100);
      expect(t.xp).toBeLessThanOrEqual(60);
      expect(t.id).toMatch(/^[a-z0-9_]{2,40}$/);
    }
  });
  it("counts only today's bets", () => {
    const c: TaskContext = {
      day: "2027-01-09",
      challengesToday: 0,
      bets: [
        { stake: 100, odds: 3, legs: [{ tier: "big" }], placedDay: "2027-01-09", settledDay: null, won: false },
        { stake: 250, odds: 5, legs: [{ tier: "regular" }, { tier: "top" }, { tier: "top" }], placedDay: "2027-01-09", settledDay: "2027-01-09", won: true },
        { stake: 500, odds: 2, legs: [{ tier: "big" }], placedDay: "2027-01-08", settledDay: "2027-01-08", won: true },
      ],
    };
    const p = (id: string) => TASKS.find((t) => t.id === id)!.progress(c);
    expect(p("place_two")).toBe(2);
    expect(p("combo_three")).toBe(1);
    expect(p("long_shot")).toBe(1);
    expect(p("big_match")).toBe(1);
    expect(p("win_one")).toBe(1);
    expect(p("stake_300")).toBe(350);
    expect(p("three_matches")).toBe(4);
  });
});
