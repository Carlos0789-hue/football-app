import { describe, expect, it } from "vitest";
import { clubReward, daysLeft, FREE_COINS_PER_SEASON, freeReward, previousSeason, seasonOf, TIERS, tierFor } from "./pass";

describe("season pass", () => {
  it("never gives coins on the Club track", () => {
    for (let t = 1; t <= TIERS; t++) expect(clubReward(t).coins).toBe(0);
  });
  it("keeps free coins within the database cap and the season budget", () => {
    for (let t = 1; t <= TIERS; t++) expect(freeReward(t).coins).toBeLessThanOrEqual(300);
    expect(FREE_COINS_PER_SEASON).toBe(980);
  });
  it("gives every tier something", () => {
    for (let t = 1; t <= TIERS; t++) {
      const f = freeReward(t);
      expect(f.coins > 0 || f.item).toBeTruthy();
      expect(clubReward(t).item).toBeTruthy();
    }
  });
  it("maps season XP to tiers", () => {
    expect(tierFor(0)).toBe(0);
    expect(tierFor(149)).toBe(0);
    expect(tierFor(150)).toBe(1);
    expect(tierFor(99_999)).toBe(30);
  });
  it("uses Madrid months", () => {
    expect(seasonOf(Date.parse("2026-12-31T23:30:00Z"))).toBe("2027-01");
    expect(seasonOf(Date.parse("2027-01-31T22:30:00Z"))).toBe("2027-01");
    expect(previousSeason("2027-01")).toBe("2026-12");
    expect(previousSeason("2027-03")).toBe("2027-02");
    expect(daysLeft(Date.parse("2027-01-01T12:00:00Z"))).toBe(31);
  });
});
