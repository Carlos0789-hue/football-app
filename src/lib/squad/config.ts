/** Every number that shapes team mode lives here, so it can be tuned in one place. */

/** Free coins for a first team. They can only be spent on footballers. */
export const START_BUDGET = 100_000;
/** Footballers a player can own at once: an eleven, five substitutes and some cover. */
export const MAX_OWNED = 25;
export const BENCH_SIZE = 5;
/**
 * Releasing a footballer returns part of what was paid (Carl, Dec 23: 50 to 70%):
 * 70% in the gameweek they were bought, 5 points less each gameweek, never below 50%.
 */
export const RELEASE_BEST = 70;
export const RELEASE_LEAST = 50;
export const RELEASE_STEP = 5;

/** Coins per team point, and the most a team can earn in one gameweek before special cards. */
export const COINS_PER_POINT = 10;
export const WEEKLY_COIN_CAP = 1_500;
/**
 * Special cards multiply the coins from their own points: x2, or x3 for the hardest
 * one of a promo (Carl, Dec 24). Team points stay the same, so the leaderboard is fair.
 * Only earned cards have a multiplier, never anything bought with gems.
 */
export const SPECIAL_COINS = 2;
export const HARDEST_COINS = 3;
/**
 * The most the multipliers can add in one gameweek, on top of WEEKLY_COIN_CAP, so the
 * bonus is always felt. The database refuses more than both together (migration 0021).
 */
export const SPECIAL_BONUS_CAP = 1_500;

/** Full chemistry (33) adds this share to a team's points. */
export const CHEMISTRY_BONUS = 0.1;

/** A star is rated 88 or higher; one can be bought per gameweek. */
export const STAR_RATING = 88;
/** Level needed to buy a footballer with at least this rating. */
export const LEVEL_GATES: [rating: number, level: number][] = [
  [94, 12],
  [91, 10],
  [88, 8],
  [85, 5],
];

export function levelNeeded(rating: number): number {
  return LEVEL_GATES.find(([r]) => rating >= r)?.[1] ?? 1;
}

/** A footballer costs their market value divided by 1,000, in coins (Carl, Dec 23). */
export function coinPrice(marketValue: number): number {
  return Math.max(100, Math.round(marketValue / 1_000));
}

export function releaseShare(gameweeksOwned: number): number {
  return Math.max(RELEASE_LEAST, RELEASE_BEST - RELEASE_STEP * Math.max(0, gameweeksOwned));
}

export function releaseValue(paid: number, gameweeksOwned: number): number {
  return Math.floor((paid * releaseShare(gameweeksOwned)) / 100);
}
