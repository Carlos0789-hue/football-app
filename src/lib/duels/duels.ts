/**
 * Ranked Duels: two players matched by rating pick 1, X or 2 on the same five matches.
 * More correct picks wins. Free to play: no coins are staked, only duel trophies move.
 */
import type { Fixture } from "../data/fixtures";
import { upcoming } from "../data/fixtures";
import type { FinalResult } from "../engine/rules";

export const SLATE_SIZE = 5;
export type DuelPick = "1" | "X" | "2";

/** The five matches open for duels right now: the next five top or big matches. */
export function currentSlate(now: number): Fixture[] {
  return upcoming(now)
    .filter((f) => f.tier !== "regular")
    .slice(0, SLATE_SIZE);
}

/** Players are only matched on exactly the same five matches. */
export function slateKey(slate: Fixture[]): string {
  return slate.map((f) => f.id).join(",");
}

export function outcomeOf(r: FinalResult): DuelPick {
  const { home, away } = r.ft;
  return home > away ? "1" : home < away ? "2" : "X";
}

/** Correct picks, given results for the matches that have finished. */
export function scorePicks(picks: Record<string, DuelPick>, results: Record<string, FinalResult | undefined>): number {
  let n = 0;
  for (const [id, pick] of Object.entries(picks)) {
    const r = results[id];
    if (r && outcomeOf(r) === pick) n++;
  }
  return n;
}

/** Trophies won or lost. Kept in step with settle_duel() in SQL. */
export const TROPHIES = { win: 30, draw: 5, loss: -20 } as const;

export const LEAGUES = [
  { name: "Bronze", from: 0 },
  { name: "Silver", from: 200 },
  { name: "Gold", from: 500 },
  { name: "Platinum", from: 900 },
  { name: "Diamond", from: 1400 },
  { name: "Champion", from: 2000 },
] as const;

export function leagueFor(rating: number): { name: string; from: number; next: { name: string; from: number } | null } {
  let i = 0;
  while (i + 1 < LEAGUES.length && rating >= LEAGUES[i + 1].from) i++;
  return { ...LEAGUES[i], next: LEAGUES[i + 1] ?? null };
}
