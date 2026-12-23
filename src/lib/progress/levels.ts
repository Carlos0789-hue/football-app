/** Level L starts at 50·L·(L−1) XP: 0, 100, 300, 600, 1,000 … Must match level_for() in SQL. */
export const MAX_LEVEL = 100;

export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelFor(xp: number): { level: number; into: number; need: number } {
  const x = Math.max(0, Math.floor(xp));
  const level = Math.min(MAX_LEVEL, Math.floor((1 + Math.sqrt(1 + x / 12.5)) / 2));
  const start = xpForLevel(level);
  const need = level >= MAX_LEVEL ? 0 : xpForLevel(level + 1) - start;
  return { level, into: x - start, need };
}

/** Coins paid once on reaching a level (from level 2). */
export function levelReward(level: number): number {
  return level >= 2 ? 50 + 10 * level : 0;
}

export const XP = { settledBet: 10, wonBet: 20, friendBet: 15 } as const;
