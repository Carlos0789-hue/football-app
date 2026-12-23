import { describe, expect, it } from "vitest";
import { marketFootballer, marketNow, MAX_DRIFT, nextPrice, priceMove } from "./form";
import { gameweek, gameweeks } from "./gameweeks";
import { allFootballers, footballerById } from "./players";
import { quickPick } from "./quick-pick";
import { START_BUDGET } from "./config";

const WEEK = 7 * 86_400_000;
const after = (n: number) => gameweek(n)!.deadline + WEEK - 3_600_000;

describe("form prices", () => {
  it("move at most 5% and ignore small gaps", () => {
    expect(priceMove(3, 3.4)).toBe(0);
    expect(priceMove(5, 3)).toBeCloseTo(0.04);
    expect(priceMove(12, 3)).toBe(0.05);
    expect(priceMove(0, 9)).toBe(-0.05);
    expect(nextPrice(10_000, 10_000, 0.05)).toBe(10_500);
    expect(nextPrice(12_900, 10_000, 0.05)).toBe(13_000);
    expect(nextPrice(7_100, 10_000, -0.05)).toBe(7_000);
  });
  it("hold still before the season and until clubs have played three matches", () => {
    for (const now of [0, gameweek(1)!.deadline, after(2)]) expect(marketNow(now).every((p, i) => p.price === allFootballers()[i].price && p.change === 0)).toBe(true);
    expect(marketNow(after(3)).some((p) => p.change !== 0)).toBe(true);
  });
  it("stay within the weekly and season limits all season", () => {
    for (let n = 3; n <= gameweeks().length; n++) {
      const before = marketNow(after(n - 1));
      marketNow(after(n)).forEach((p, i) => {
        const base = footballerById(p.id)!;
        expect(Math.abs(p.price - before[i].price)).toBeLessThanOrEqual(before[i].price * 0.05 + 1);
        expect(p.price).toBeGreaterThanOrEqual(Math.floor(base.price * (1 - MAX_DRIFT)));
        expect(p.price).toBeLessThanOrEqual(Math.ceil(base.price * (1 + MAX_DRIFT)));
        expect(Math.abs(p.rating - base.rating)).toBeLessThanOrEqual(3);
      });
    }
  });
  it("rise and fall about equally often, so the market doesn't inflate", () => {
    const end = marketNow(after(20));
    const sum = (l: { price: number }[]) => l.reduce((s, p) => s + p.price, 0);
    expect(sum(end) / sum(allFootballers())).toBeGreaterThan(0.85);
    expect(sum(end) / sum(allFootballers())).toBeLessThan(1.15);
  });
  it("don't change while a gameweek is running", () => {
    const p = allFootballers()[0].id;
    expect(marketFootballer(p, gameweek(6)!.deadline)).toBe(marketFootballer(p, gameweek(6)!.deadline + 86_400_000));
  });
  it("still give a full ready-made team at today's prices", () => {
    for (const n of [5, 12, 20])
      for (let i = 0; i < 30; i++) {
        const q = quickPick(`form-${i}`, marketNow(after(n)));
        expect(q.cards.every(Boolean)).toBe(true);
        expect(q.cards.reduce((s, c) => s + c.price, 0)).toBeLessThanOrEqual(START_BUDGET);
      }
  });
});
