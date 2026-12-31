import { describe, expect, it } from "vitest";
import { inviteState } from "./rules";

const DAY = 86_400_000;

describe("invite progress", () => {
  it("counts bets and days in the first week", () => {
    expect(inviteState(0, 2, false, DAY * 1.5)).toEqual({ kind: "playing", bets: 2, daysLeft: 6 });
    expect(inviteState(0, 9, false, DAY)).toEqual({ kind: "playing", bets: 5, daysLeft: 6 });
  });
  it("ends after a week, but a paid reward stays", () => {
    expect(inviteState(0, 4, false, 7 * DAY)).toEqual({ kind: "ended" });
    expect(inviteState(0, 5, true, 30 * DAY)).toEqual({ kind: "rewarded" });
  });
});
