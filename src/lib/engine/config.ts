/**
 * Economy and pricing rules agreed with Carl (Dec 2026).
 * Every number that shapes the coin economy lives here so it can be tuned in one place.
 */

/** How much hype a match has. Decides the maximum win per bet. */
export type MatchTier = "regular" | "top" | "big";

/** Maximum coins a single bet can return (stake included), by match tier. */
export const MAX_WIN: Record<MatchTier, number> = {
  regular: 2_500,
  top: 5_000,
  big: 15_000,
};

/** One boosted bet per week on a Big Match may return up to this. */
export const BOOSTED_BIG_BET_MAX_WIN = 25_000;

/** Competition strength, used to pick the bookmaker margin. */
export type CompetitionLevel = "elite" | "standard";

/** Market families. Each has its own margin, like a real bookmaker. */
export type MarketFamily =
  | "result" // 1X2, double chance, draw no bet
  | "goals" // over/under, both teams to score, team totals
  | "handicap"
  | "halves"
  | "scorers"
  | "specials" // corners, cards
  | "correctScore";

/**
 * Overround per market family (0.05 = 5%).
 * Main markets on elite games are tight; props and correct score are expensive,
 * so greedy long shots lose coins over time.
 */
export const MARGIN: Record<CompetitionLevel, Record<MarketFamily, number>> = {
  elite: {
    result: 0.05,
    goals: 0.06,
    handicap: 0.06,
    halves: 0.08,
    scorers: 0.14,
    specials: 0.12,
    correctScore: 0.22,
  },
  standard: {
    result: 0.075,
    goals: 0.08,
    handicap: 0.08,
    halves: 0.1,
    scorers: 0.18,
    specials: 0.15,
    correctScore: 0.25,
  },
};

/** Cash out keeps this share of the fair value as margin. */
export const CASH_OUT_MARGIN = 0.08;

/** Odds limits. */
export const MIN_ODDS = 1.01;
export const MAX_SINGLE_ODDS = 251;
export const MAX_COMBO_LEGS = 12;

/** Selections priced above this fair probability are hidden (no value, near-certain). */
export const MAX_SHOWN_PROBABILITY = 0.985;
/** Selections priced below this fair probability are hidden (noise). */
export const MIN_SHOWN_PROBABILITY = 0.004;

/** Stakes. */
export const MIN_STAKE = 10;
export const DEFAULT_DAILY_STAKE_LIMIT = 5_000;
