import type { FinalResult } from "../engine/rules";
import { CLUBS } from "../data/clubs";
import { allFixtures, type Fixture } from "../data/fixtures";
import { dayKey } from "../data/legs";
import { resultMarket } from "../data/odds";
import { addDays, weekOf, type Outcome } from "./rules";

/**
 * Clan Wars. Every member picks 5 of the weekend's war matches for free. Each
 * starter meets the opponent's starter in the same line-up place: their points
 * add to the clan's total, and winning the duel adds a bonus.
 */
export const WAR_MATCHES = 12;
export const WAR_PICKS = 5;
export const DUEL_BONUS = 25;
export const SCORE_BONUS = 50;
/** Long shots are worth more, up to this, so one pick can't decide a war alone. */
export const MAX_PICK_POINTS = 100;
export const HOUSE_NAME = "Futero House";

export interface WarPick {
  fixture: string;
  pick: Outcome;
  odds: number;
  home: number | null;
  away: number | null;
}

export type Results = Record<string, FinalResult | undefined>;

const TIER = { big: 0, top: 1, regular: 2 };
const strength = (f: Fixture) => CLUBS[f.homeId].attack + CLUBS[f.awayId].attack;

/** The biggest matches from Friday to Sunday of a week, biggest first. */
export function warSlate(week: string, fixtures: Fixture[] = allFixtures()): Fixture[] {
  const days = new Set([4, 5, 6].map((d) => addDays(week, d)));
  return fixtures
    .filter((f) => days.has(dayKey(f.kickoff)))
    .sort((a, b) => TIER[a.tier] - TIER[b.tier] || strength(b) - strength(a) || a.id.localeCompare(b.id))
    .slice(0, WAR_MATCHES);
}

/** This week's war, or the next week that has matches. */
export function warWeek(now: number): string | null {
  const first = weekOf(now);
  for (let i = 0; i < 10; i++) {
    const week = addDays(first, 7 * i);
    if (warSlate(week).length >= WAR_PICKS) return week;
  }
  return null;
}

/** Line-ups close at the first kick-off. */
export const warLock = (slate: Fixture[]) => Math.min(...slate.map((f) => f.kickoff));

export function pickOdds(f: Fixture): Record<Outcome, number> | null {
  const m = resultMarket(f);
  if (!m) return null;
  const odds = {} as Record<Outcome, number>;
  for (const s of m.selections) if (s.rule.kind === "result") odds[s.rule.pick] = s.odds;
  return odds["1"] && odds.X && odds["2"] ? odds : null;
}

export const outcomeOf = (home: number, away: number): Outcome => (home > away ? "1" : home < away ? "2" : "X");

export const pickValue = (odds: number) => Math.min(MAX_PICK_POINTS, Math.round(odds * 10));

/** Points of one pick, or null while the match isn't finished. Cancelled matches score 0. */
export function pickPoints(p: WarPick, r: FinalResult | undefined): number | null {
  if (!r) return null;
  if (r.status !== "finished" || outcomeOf(r.ft.home, r.ft.away) !== p.pick) return 0;
  return pickValue(p.odds) + (p.home === r.ft.home && p.away === r.ft.away ? SCORE_BONUS : 0);
}

export const totalPoints = (picks: WarPick[], results: Results) => picks.reduce((n, p) => n + (pickPoints(p, results[p.fixture]) ?? 0), 0);

/** The House side backs the favourite in the five biggest matches. */
export function housePicks(slate: Fixture[]): WarPick[] {
  return slate.slice(0, WAR_PICKS).flatMap((f) => {
    const odds = pickOdds(f);
    if (!odds) return [];
    const pick = (["1", "X", "2"] as const).reduce((a, b) => (odds[b] < odds[a] ? b : a));
    return [{ fixture: f.id, pick, odds: odds[pick], home: null, away: null }];
  });
}

export interface Side {
  /** Points of each starter in line-up order. */
  points: number[];
}

export interface Board {
  duels: { a: number; b: number; winner: "a" | "b" | null }[];
  a: number;
  b: number;
}

/** Compares both sides place by place. Only the first `size` starters count, so a small clan can beat a big one. */
export function warBoard(a: Side, b: Side, size: number): Board {
  const duels: Board["duels"] = [];
  for (let i = 0; i < size; i++) {
    const x = a.points[i] ?? 0;
    const y = b.points[i] ?? 0;
    duels.push({ a: x, b: y, winner: x > y ? "a" : y > x ? "b" : null });
  }
  const sum = (side: "a" | "b") => duels.reduce((n, d) => n + d[side] + (d.winner === side ? DUEL_BONUS : 0), 0);
  return { duels, a: sum("a"), b: sum("b") };
}
