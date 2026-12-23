/** Daily stake limit choices and break lengths offered to players. Must stay within the database checks. */
export const STAKE_LIMITS = [100, 250, 500, 1000, 2500, 5000] as const;
export const BREAK_DAYS = [1, 7, 30] as const;

/**
 * Bets per day (Madrid calendar day). The live numbers sit in the database table
 * game_settings (daily_bets_free, daily_bets_club) so they can be changed without a release;
 * these are the fallbacks and the practice-mode limit. Friend bets and duels don't count.
 */
export const DAILY_BETS_FREE = 2;
export const DAILY_BETS_CLUB = 5;
