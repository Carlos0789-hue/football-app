import { maxWin, totalOdds, validateBet, type BetError, type Leg } from "../engine/bets";
import { fixtureById } from "../data/fixtures";
import { legFor } from "../data/legs";
import { marketsFor } from "../data/odds";

/** What the browser sends: only which selections, never odds. */
export interface Pick {
  matchId: string;
  marketId: string;
  selectionId: string;
}

export interface PricedLeg extends Leg {
  label: string;
  marketName: string;
  matchLabel: string;
  kickoff: number;
}

export type SlipError = BetError | "unknown_selection" | "kicked_off";

/**
 * Re-prices a slip on the server from the engine, so a bet is always placed at
 * the server's odds and tier, whatever the browser claims.
 */
export function priceSlip(picks: Pick[], stake: number, now: number): { error: SlipError } | { legs: PricedLeg[]; totalOdds: number; maxWin: number } {
  const legs: PricedLeg[] = [];
  for (const p of picks) {
    const f = fixtureById(p.matchId);
    if (!f) return { error: "unknown_selection" };
    if (f.kickoff <= now) return { error: "kicked_off" };
    const m = marketsFor(f).find((x) => x.id === p.marketId);
    const s = m?.selections.find((x) => legFor(f, m, x).selectionId === p.selectionId);
    if (!m || !s) return { error: "unknown_selection" };
    const l = legFor(f, m, s);
    legs.push({ ...l });
  }
  const err = validateBet({ stake, legs });
  if (err) return { error: err };
  return { legs, totalOdds: Number(totalOdds(legs).toFixed(2)), maxWin: maxWin({ legs }) };
}
