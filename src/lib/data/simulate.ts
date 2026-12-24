import type { FinalResult, Goal } from "../engine/rules";
import { CLUBS } from "./clubs";
import { expectedGoals } from "./competitions";
import { competitionById, type Fixture } from "./fixtures";

/**
 * Practice results for sample fixtures, so the whole bet → settlement → payout
 * loop can be tested before the live data feed is connected. Deterministic:
 * a fixture always gets the same result. Replaced by real results from the feed.
 */

/** Small seeded generator (mulberry32) from a string. */
export function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function poisson(lambda: number, r: () => number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
}

/** Minutes after kick-off when a match counts as finished. */
export const MATCH_LENGTH_MIN = 115;

export function isFinished(f: Fixture, now: number): boolean {
  return now >= f.kickoff + MATCH_LENGTH_MIN * 60_000;
}

export function simulateResult(f: Fixture): FinalResult {
  const r = rng(f.id);
  const comp = competitionById(f.competitionId);
  const { lambdaHome, lambdaAway } = expectedGoals(comp, CLUBS[f.homeId], CLUBS[f.awayId]);
  const home = poisson(lambdaHome, r);
  const away = poisson(lambdaAway, r);
  const goals: Goal[] = [];
  for (const [side, n] of [["home", home], ["away", away]] as const)
    for (let i = 0; i < n; i++) goals.push({ minute: 1 + Math.floor(r() * 90), side });
  goals.sort((a, b) => a.minute - b.minute);
  const ht = {
    home: goals.filter((g) => g.side === "home" && g.minute <= 45).length,
    away: goals.filter((g) => g.side === "away" && g.minute <= 45).length,
  };
  return {
    status: "finished",
    ft: { home, away },
    ht,
    goals,
    appeared: [],
    corners: poisson(10, r),
    cards: poisson(4.2, r),
  };
}
