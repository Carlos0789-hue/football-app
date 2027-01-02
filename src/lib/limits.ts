/** Daily stake limit choices and break lengths offered to players. Must stay within the database checks. */
export const STAKE_LIMITS = [100, 250, 500, 1000, 2500, 5000] as const;
export const BREAK_DAYS = [1, 7, 30] as const;

/**
 * Bets per day (Madrid calendar day). The live numbers sit in the database table
 * game_settings (daily_bets_free, daily_bets_club) so they can be changed without a release;
 * these are the fallbacks and the practice-mode limit. Friend bets and duels don't count.
 */
export const DAILY_BETS_FREE = 5;
export const DAILY_BETS_CLUB = 10;

/** Most coins a player can be paid from won bets in one Madrid day (friend bets don't count). Live value: game_settings.daily_win_cap. */
export const DAILY_WIN_CAP = 25_000;

/** Finished bets needed in a month to appear on the betting leaderboard. Live value: game_settings.leaderboard_min_bets. */
export const LEADERBOARD_MIN_BETS = 15;

/** Shown when a new account reaches its friend bet limit. Live values: game_settings.new_account_friend_bet and new_account_friend_total. */
export const NEW_ACCOUNT_LIMIT = "In your first week you can bet up to 100 coins at a time with friends, and be down 300 in total. After that, there's no such limit.";
