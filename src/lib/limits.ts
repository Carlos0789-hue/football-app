/** Daily stake limit choices and break lengths offered to players. Must stay within the database checks. */
export const STAKE_LIMITS = [100, 250, 500, 1000, 2500, 5000] as const;
export const BREAK_DAYS = [1, 7, 30] as const;
