import { describe, expect, it } from "vitest";
import { balance, canPayout, canStake, friendPayouts, stakedToday, type Entry } from "./wallet";

const now = 1_800_000_000_000;
const e = (kind: Entry["kind"], amount: number, ago = 0, ref?: string): Entry => ({ id: Math.random().toString(36), kind, amount, at: now - ago, ref });

describe("wallet", () => {
  const w: Entry[] = [e("welcome", 1000, 3 * 86_400_000), e("stake", -300, 3_600_000), e("stake", -200, 2 * 86_400_000), e("payout", 500, 3_000_000, "bet1")];

  it("balance is the sum of the ledger", () => {
    expect(balance(w)).toBe(1000);
  });

  it("counts only the last 24 hours towards the daily limit", () => {
    expect(stakedToday(w, now)).toBe(300);
  });

  it("refuses stakes above balance, daily limit, or bad amounts", () => {
    expect(canStake(w, 1001, now)).toBe("insufficient_funds");
    expect(canStake(w, 800, now, 1000)).toBe("daily_limit");
    expect(canStake(w, 0, now)).toBe("bad_amount");
    expect(canStake(w, 10.5, now)).toBe("bad_amount");
    expect(canStake(w, 700, now, 1000)).toBeNull();
  });

  it("never pays the same bet twice", () => {
    expect(canPayout(w, "bet1", 100)).toBe("duplicate_payout");
    expect(canPayout(w, "bet2", 100)).toBeNull();
  });
});

describe("friend bets", () => {
  it("winner takes the pot, draw burns both stakes, void refunds", () => {
    expect(friendPayouts(100, "a")).toEqual({ a: 200, b: 0 });
    expect(friendPayouts(100, "b")).toEqual({ a: 0, b: 200 });
    expect(friendPayouts(100, "draw")).toEqual({ a: 0, b: 0 });
    expect(friendPayouts(100, "void")).toEqual({ a: 100, b: 100 });
  });

  it("never creates coins", () => {
    for (const o of ["a", "b", "draw", "void"] as const) {
      const p = friendPayouts(250, o);
      expect(p.a + p.b).toBeLessThanOrEqual(500);
    }
  });
});
