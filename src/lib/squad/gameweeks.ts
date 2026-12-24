import { allFixtures, SCHEDULE_START, type Fixture } from "../data/fixtures";
import { isFinished } from "../data/simulate";
import { seasonOf } from "../season/pass";

/**
 * Gameweeks run Friday to Thursday (UTC). Line-ups lock when a gameweek's first
 * match kicks off; the next gameweek then opens for changes.
 */
const DAY = 86_400_000;
const FIRST_FRIDAY = SCHEDULE_START - DAY;

export interface Gameweek {
  number: number;
  /** First kick-off: line-ups lock here. */
  deadline: number;
  fixtures: Fixture[];
}

let cache: Gameweek[] | null = null;

export function gameweeks(): Gameweek[] {
  if (cache) return cache;
  const map = new Map<number, Fixture[]>();
  for (const f of allFixtures()) {
    const n = Math.floor((f.kickoff - FIRST_FRIDAY) / (7 * DAY)) + 1;
    const list = map.get(n);
    if (list) list.push(f);
    else map.set(n, [f]);
  }
  cache = [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([number, fixtures]) => ({ number, fixtures, deadline: Math.min(...fixtures.map((f) => f.kickoff)) }));
  return cache;
}

export const gameweek = (n: number) => gameweeks().find((g) => g.number === n);

/** The gameweek whose line-up can still be changed, or undefined after the last one. */
export const openGameweek = (now: number) => gameweeks().find((g) => g.deadline > now);

/** Gameweeks whose line-ups are locked, oldest first. */
export const lockedGameweeks = (now: number) => gameweeks().filter((g) => g.deadline <= now);

export const isOver = (g: Gameweek, now: number) => g.fixtures.every((f) => isFinished(f, now));

/** The leaderboard season: every gameweek that starts in the same month as the latest one. */
export function seasonGameweeks(now: number): { from: number; to: number; month: number } {
  const current = lockedGameweeks(now).at(-1) ?? gameweeks()[0];
  const same = gameweeks().filter((g) => seasonOf(g.deadline) === seasonOf(current.deadline));
  return { from: same[0].number, to: same.at(-1)!.number, month: current.deadline };
}

/** Every gameweek that starts in a season (YYYY-MM, Madrid time), or null if none does. */
export function gameweeksOfSeason(season: string): Gameweek[] | null {
  const list = gameweeks().filter((g) => seasonOf(g.deadline) === season);
  return list.length ? list : null;
}
