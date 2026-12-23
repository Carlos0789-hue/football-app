/**
 * Monthly seasons and the season pass. A season is a calendar month in Madrid time.
 * Free track: coins and cosmetics. Club track: cosmetics only, never coins
 * (paid membership must never turn into coins). Must match claim_pass_tier() in SQL.
 */

export const TIERS = 30;
export const XP_PER_TIER = 150;

export interface PassReward {
  tier: number;
  coins: number;
  item: string | null;
  label: string;
}

const COSMETICS = ["Sticker", "Card trim", "Profile frame", "Banner", "Name colour"] as const;

export function freeReward(tier: number): PassReward {
  if (tier === TIERS) return { tier, coins: 300, item: "season-badge", label: "300 coins + season badge" };
  if (tier % 10 === 0) return { tier, coins: 100, item: null, label: "100 coins" };
  if (tier % 2 === 0) return { tier, coins: 40, item: null, label: "40 coins" };
  const cosmetic = COSMETICS[((tier - 1) / 2) % 2 === 0 ? 0 : 1];
  return { tier, coins: 0, item: `free-${cosmetic.toLowerCase().replace(/ /g, "-")}-${tier}`, label: cosmetic };
}

export function clubReward(tier: number): PassReward {
  if (tier === TIERS) return { tier, coins: 0, item: "club-animated-frame", label: "Animated profile frame" };
  if (tier % 5 === 0) return { tier, coins: 0, item: `club-emote-${tier}`, label: "Club emote" };
  const cosmetic = COSMETICS[tier % COSMETICS.length];
  return { tier, coins: 0, item: `club-${cosmetic.toLowerCase().replace(/ /g, "-")}-${tier}`, label: cosmetic };
}

export function tierFor(seasonXp: number): number {
  return Math.min(TIERS, Math.floor(Math.max(0, seasonXp) / XP_PER_TIER));
}

/** Season id (YYYY-MM) for a moment, in Madrid time. */
export function seasonOf(ms: number): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" }).formatToParts(ms);
  return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}`;
}

export function previousSeason(season: string): string {
  const [y, m] = season.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export function seasonName(season: string): string {
  const [y, m] = season.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Days left in the season containing `ms` (Madrid time), at least 1. */
export function daysLeft(ms: number): number {
  const [y, m] = seasonOf(ms).split("-").map(Number);
  const nextStartUtc = Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1) - 60 * 60_000; // Madrid is UTC+1/+2; 1h early is close enough for a count
  return Math.max(1, Math.ceil((nextStartUtc - ms) / 86_400_000));
}

export const FREE_COINS_PER_SEASON = Array.from({ length: TIERS }, (_, i) => freeReward(i + 1).coins).reduce((a, b) => a + b, 0);
