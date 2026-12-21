import type { MatchTier } from "../engine/config";
import { CLUBS, LEAGUE_CLUBS } from "./clubs";
import { COMPETITIONS, matchTier, type Club, type Competition } from "./competitions";

/**
 * Sample fixtures for the next 20 matchdays, used until the live feed
 * (Sportmonks) provides the real schedule. Deterministic: the same input
 * always gives the same fixtures, ids and kick-off times.
 */
export interface Fixture {
  id: string;
  competitionId: string;
  /** Matchday within the competition (or round label for knockouts). */
  round: string;
  homeId: string;
  awayId: string;
  /** Kick-off, ms since epoch (UTC). */
  kickoff: number;
  tier: MatchTier;
}

/** First weekend of the sample schedule: Saturday 2 January 2027. */
export const SCHEDULE_START = Date.UTC(2027, 0, 2);
export const MATCHDAYS = 20;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Kick-off slots across a weekend, as offsets from Saturday 00:00 UTC (CET is UTC+1 in winter). */
const SLOTS = [
  -DAY + 20 * HOUR, // Friday 21:00 CET
  13 * HOUR, // Saturday 14:00
  15 * HOUR + 15 * 60_000, // 16:15
  17 * HOUR + 30 * 60_000, // 18:30
  20 * HOUR, // 21:00
  DAY + 13 * HOUR, // Sunday 14:00
  DAY + 15 * HOUR + 15 * 60_000,
  DAY + 17 * HOUR + 30 * 60_000,
  DAY + 20 * HOUR,
  DAY + 20 * HOUR, // Two games at the late Sunday slot when a league has 10 per round
];

/** Double round robin by the circle method: every club meets every other club home and away. */
export function roundRobin(ids: string[]): [string, string][][] {
  const teams = ids.length % 2 ? [...ids, "bye"] : [...ids];
  const n = teams.length;
  const rounds: [string, string][][] = [];
  const rot = teams.slice(1);
  for (let r = 0; r < n - 1; r++) {
    const order = [teams[0], ...rot];
    const games: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      if (a === "bye" || b === "bye") continue;
      // Alternate home and away so no club plays at home every week.
      games.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(games);
    rot.unshift(rot.pop()!);
  }
  return [...rounds, ...rounds.map((g) => g.map(([h, a]) => [a, h] as [string, string]))];
}

function leagueFixtures(comp: Competition, clubs: Club[]): Fixture[] {
  const rounds = roundRobin(clubs.map((c) => c.id));
  // Mid-season: the January weekend after the winter break is round 18 in a 20-club league.
  const first = clubs.length >= 20 ? 17 : 15;
  const out: Fixture[] = [];
  for (let k = 0; k < MATCHDAYS; k++) {
    const idx = first + k;
    const games = rounds[idx % rounds.length];
    const weekend = SCHEDULE_START + k * 7 * DAY;
    games.forEach(([h, a], i) => {
      const home = CLUBS[h];
      const away = CLUBS[a];
      out.push({
        id: `${comp.id}-${idx + 1}-${h}-${a}`,
        competitionId: comp.id,
        round: `Matchday ${idx + 1}`,
        homeId: h,
        awayId: a,
        kickoff: weekend + SLOTS[i % SLOTS.length],
        tier: matchTier(comp, home, away),
      });
    });
  }
  return out;
}

/** Sample Champions League round of 16, two legs, Tuesday/Wednesday nights at 21:00 CET. */
const UCL_TIES: [string, string][] = [
  ["psg", "liverpool"],
  ["barcelona", "inter"],
  ["bayern", "arsenal"],
  ["real-madrid", "man-city"],
  ["atletico", "dortmund"],
  ["napoli", "chelsea"],
  ["leverkusen", "juventus"],
  ["milan", "newcastle"],
];

function uclFixtures(comp: Competition): Fixture[] {
  const out: Fixture[] = [];
  // First legs 16/17 Feb and 23/24 Feb 2027; return legs three weeks later.
  const firstLegDays = [Date.UTC(2027, 1, 16), Date.UTC(2027, 1, 17), Date.UTC(2027, 1, 23), Date.UTC(2027, 1, 24)];
  UCL_TIES.forEach(([a, b], i) => {
    const day1 = firstLegDays[Math.floor(i / 2)];
    const day2 = day1 + 21 * DAY;
    for (const [h, aw, day, leg] of [
      [a, b, day1, 1],
      [b, a, day2, 2],
    ] as const) {
      out.push({
        id: `${comp.id}-r16-${leg}-${h}-${aw}`,
        competitionId: comp.id,
        round: `Round of 16 · Leg ${leg}`,
        homeId: h,
        awayId: aw,
        kickoff: day + 20 * HOUR,
        tier: matchTier(comp, CLUBS[h], CLUBS[aw], { knockout: true }),
      });
    }
  });
  return out;
}

let cache: Fixture[] | null = null;

/** Every sample fixture, sorted by kick-off. */
export function allFixtures(): Fixture[] {
  if (cache) return cache;
  const list: Fixture[] = [];
  for (const comp of COMPETITIONS) {
    if (comp.id === "ucl") list.push(...uclFixtures(comp));
    else list.push(...leagueFixtures(comp, LEAGUE_CLUBS[comp.id]));
  }
  cache = list.sort((x, y) => x.kickoff - y.kickoff || x.id.localeCompare(y.id));
  return cache;
}

export function fixtureById(id: string): Fixture | undefined {
  return allFixtures().find((f) => f.id === id);
}

export function competitionById(id: string): Competition {
  const c = COMPETITIONS.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown competition ${id}`);
  return c;
}

/** Fixtures that have not kicked off yet at `now`. Before the schedule starts, the first weekend counts as upcoming. */
export function upcoming(now: number): Fixture[] {
  return allFixtures().filter((f) => f.kickoff > now);
}
