/**
 * The ten card ranks. A player's rank depends on their place among all players:
 * `share` is the top part of the world ranking that holds the rank or better,
 * so the ladder works with 50 players as well as with 5 million.
 */
export interface Rank {
  name: string;
  /** Lowest number a card of this rank shows. */
  number: number;
  share: number;
  /** The rank's own light, behind the jersey and in the bars on the back. */
  light: string;
  /** public/cards/<art>.webp, and <art>-small.webp for cards in lists. */
  art: string;
  /** A wreath takes up the bottom of the card, so the jersey is smaller and the name sits lower. */
  wreath?: true;
}

export const RANKS: Rank[] = [
  { name: "Starter", number: 54, share: 1, light: "#f3b27c", art: "rank-1" },
  { name: "Amateur", number: 60, share: 0.8, light: "#ffc193", art: "rank-2" },
  { name: "Intermediate", number: 66, share: 0.6, light: "#e6e9f2", art: "rank-3" },
  { name: "Skilled", number: 72, share: 0.45, light: "#e8f0ff", art: "rank-4" },
  { name: "Advanced", number: 76, share: 0.32, light: "#a9ccff", art: "rank-5" },
  { name: "Expert", number: 80, share: 0.22, light: "#a9ccff", art: "rank-6" },
  { name: "Elite", number: 84, share: 0.14, light: "#d9a8ff", art: "rank-7" },
  { name: "Master", number: 88, share: 0.08, light: "#ffdf90", art: "rank-8" },
  { name: "Champion", number: 92, share: 0.04, light: "#ffdf90", art: "rank-9", wreath: true },
  { name: "Global Elite", number: 96, share: 0.01, light: "#efe4ff", art: "rank-10", wreath: true },
];

/** Last place that still holds a rank. Rounded up, so every rank has at least one spot. */
export function lastPlace(rank: number, total: number): number {
  return Math.ceil(Number((RANKS[rank].share * total).toFixed(6)));
}

export interface Standing {
  rank: number;
  /** The number on the card, 54 to 99. */
  number: number;
  place: number;
  total: number;
  /** Progress through the current rank, 0 to 1. */
  progress: number;
}

/** `ranked` is false until a player has earned something, so new cards always start as Starter. */
export function standing(place: number, total: number, ranked: boolean): Standing {
  if (!ranked) return { rank: 0, number: RANKS[0].number, place, total, progress: 0 };
  let rank = 0;
  for (let i = RANKS.length - 1; i > 0; i--) {
    if (place <= lastPlace(i, total)) {
      rank = i;
      break;
    }
  }
  const from = lastPlace(rank, total);
  const to = rank + 1 < RANKS.length ? lastPlace(rank + 1, total) : 0;
  const progress = from > to ? Math.min(1, Math.max(0, (from - place) / (from - to))) : 0;
  const span = (RANKS[rank + 1]?.number ?? 100) - RANKS[rank].number;
  return { rank, number: RANKS[rank].number + Math.min(span - 1, Math.floor(progress * span)), place, total, progress };
}
