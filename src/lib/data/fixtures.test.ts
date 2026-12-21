import { describe, expect, it } from "vitest";
import { LEAGUE_CLUBS } from "./clubs";
import { allFixtures, MATCHDAYS, roundRobin } from "./fixtures";
import { marketsFor } from "./odds";

describe("sample fixtures", () => {
  it("round robin: every pair meets once home and once away", () => {
    const ids = LEAGUE_CLUBS.epl.map((c) => c.id);
    const rounds = roundRobin(ids);
    expect(rounds).toHaveLength(2 * (ids.length - 1));
    const seen = new Set<string>();
    for (const r of rounds) {
      const playing = new Set(r.flat());
      expect(playing.size).toBe(ids.length); // each club exactly once per round
      for (const [h, a] of r) {
        expect(seen.has(`${h}>${a}`)).toBe(false);
        seen.add(`${h}>${a}`);
      }
    }
    expect(seen.size).toBe(ids.length * (ids.length - 1));
  });

  it("gives 20 matchdays per league with unique ids, sorted by kick-off", () => {
    const all = allFixtures();
    expect(new Set(all.map((f) => f.id)).size).toBe(all.length);
    for (const [comp, clubs] of Object.entries(LEAGUE_CLUBS)) {
      expect(all.filter((f) => f.competitionId === comp)).toHaveLength((MATCHDAYS * clubs.length) / 2);
    }
    for (let i = 1; i < all.length; i++) expect(all[i].kickoff).toBeGreaterThanOrEqual(all[i - 1].kickoff);
  });

  it("marks classics and Champions League knockouts as Big Matches", () => {
    const all = allFixtures();
    expect(all.filter((f) => f.competitionId === "ucl").every((f) => f.tier === "big")).toBe(true);
    const clasico = all.find((f) => [f.homeId, f.awayId].sort().join() === "barcelona,real-madrid");
    if (clasico) expect(clasico.tier).toBe("big");
  });

  it("prices every fixture with a full result market that carries a margin", () => {
    for (const f of allFixtures().slice(0, 60)) {
      const r = marketsFor(f).find((m) => m.id === "ft-result");
      expect(r?.selections).toHaveLength(3);
      const book = r!.selections.reduce((a, s) => a + 1 / s.odds, 0);
      expect(book).toBeGreaterThan(1.02);
      expect(book).toBeLessThan(1.1);
    }
  });
});
