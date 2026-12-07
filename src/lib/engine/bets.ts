import {
  BOOSTED_BIG_BET_MAX_WIN,
  CASH_OUT_MARGIN,
  MAX_COMBO_LEGS,
  MAX_WIN,
  MIN_STAKE,
  type MatchTier,
} from "./config";
import { settle, type FinalResult, type Rule, type Verdict } from "./rules";

export interface Leg {
  matchId: string;
  marketId: string;
  selectionId: string;
  rule: Rule;
  /** Odds locked when the bet was placed. */
  odds: number;
  tier: MatchTier;
  /** Filled in when the leg is settled. */
  verdict?: Verdict;
}

export interface Bet {
  stake: number;
  legs: Leg[];
  /** One boosted bet per week on a Big Match. */
  boosted?: boolean;
}

export type BetError =
  | "no_legs"
  | "too_many_legs"
  | "stake_too_low"
  | "same_match_conflict"
  | "duplicate_market"
  | "boost_not_allowed";

/** Total odds of a bet: product of all legs. */
export function totalOdds(legs: Pick<Leg, "odds">[]): number {
  return legs.reduce((acc, l) => acc * l.odds, 1);
}

/** The highest possible return of a bet. A combo uses the lowest tier among its legs. */
export function maxWin(bet: Pick<Bet, "legs" | "boosted">): number {
  if (bet.boosted) return BOOSTED_BIG_BET_MAX_WIN;
  return Math.min(...bet.legs.map((l) => MAX_WIN[l.tier]));
}

/** What a bet would return if every leg wins, after the payout cap. */
export function potentialReturn(bet: Bet): number {
  return Math.min(Math.floor(bet.stake * totalOdds(bet.legs)), maxWin(bet));
}

/**
 * Check a bet before it is placed. Combos may hold one selection per match
 * (same-match combinations belong to the bet builder, which prices them jointly).
 */
export function validateBet(bet: Bet): BetError | null {
  if (bet.legs.length === 0) return "no_legs";
  if (bet.legs.length > MAX_COMBO_LEGS) return "too_many_legs";
  if (!Number.isInteger(bet.stake) || bet.stake < MIN_STAKE) return "stake_too_low";
  if (bet.legs.length > 1) {
    const matches = new Set(bet.legs.map((l) => l.matchId));
    if (matches.size !== bet.legs.length) return "same_match_conflict";
  }
  const markets = new Set(bet.legs.map((l) => `${l.matchId}|${l.marketId}`));
  if (markets.size !== bet.legs.length) return "duplicate_market";
  if (bet.boosted && (bet.legs.length !== 1 || bet.legs[0].tier !== "big")) return "boost_not_allowed";
  return null;
}

export type BetStatus = "open" | "won" | "lost" | "void";

export interface Settlement {
  status: BetStatus;
  /** Coins paid back to the wallet (0 while open or lost). */
  payout: number;
}

/**
 * Settle a bet from the results known so far. A lost leg ends the bet at once;
 * void legs count as odds 1.00; the bet stays open while any leg is undecided.
 */
export function settleBet(bet: Bet, results: Record<string, FinalResult | undefined>): { legs: Leg[]; result: Settlement } {
  const legs = bet.legs.map((l) => {
    if (l.verdict) return l;
    const r = results[l.matchId];
    return r ? { ...l, verdict: settle(l.rule, r) } : l;
  });
  if (legs.some((l) => l.verdict === "lost")) return { legs, result: { status: "lost", payout: 0 } };
  if (legs.some((l) => !l.verdict)) return { legs, result: { status: "open", payout: 0 } };
  if (legs.every((l) => l.verdict === "void")) return { legs, result: { status: "void", payout: bet.stake } };
  const odds = totalOdds(legs.filter((l) => l.verdict === "won"));
  const payout = Math.min(Math.floor(bet.stake * odds), maxWin(bet));
  return { legs, result: { status: "won", payout } };
}

/**
 * Cash out value now. `winProb` gives the current fair probability that an
 * undecided leg wins (from the live pricing model). Returns 0 when the bet is lost.
 */
export function cashOutValue(bet: Bet, winProb: (leg: Leg) => number): number {
  if (bet.legs.some((l) => l.verdict === "lost")) return 0;
  let fairOdds = 1;
  let p = 1;
  for (const l of bet.legs) {
    if (l.verdict === "won") fairOdds *= l.odds;
    else if (l.verdict === "void") continue;
    else {
      fairOdds *= l.odds;
      p *= Math.min(1, Math.max(0, winProb(l)));
    }
  }
  const fullReturn = Math.min(bet.stake * fairOdds, maxWin(bet));
  return Math.floor(fullReturn * p * (1 - CASH_OUT_MARGIN));
}

/**
 * Partial cash out: take `share` (0..1) of the value now, keep the rest running.
 * Returns the coins paid now and the stake that stays on the bet.
 */
export function partialCashOut(bet: Bet, share: number, winProb: (leg: Leg) => number) {
  const s = Math.min(1, Math.max(0, share));
  const value = cashOutValue(bet, winProb);
  const paid = Math.floor(value * s);
  const remainingStake = Math.floor(bet.stake * (1 - s));
  return { paid, remainingStake };
}
