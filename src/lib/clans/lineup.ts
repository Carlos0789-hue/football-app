import type { StyleId } from "../card/stats";

/** 4-3-3, front to back. The last line is the goalkeeper. */
export const LINES = [3, 3, 4, 1] as const;

const HOME_LINE: Record<StyleId, number> = { winger: 0, playmaker: 1, defender: 2 };
/** Where a player goes when their own line is full. */
const NEXT: Record<StyleId, number[]> = { winger: [0, 1, 2, 3], playmaker: [1, 0, 2, 3], defender: [2, 3, 1, 0] };

/**
 * The best bettor of the week: the highest betting form, then line-up order. Not simply
 * the first place, since players who join midweek line up behind the others.
 * Nobody until someone has form. The database keeps the same rule in award_clan_crowns.
 */
export function bestBettor<T extends { slot: number | null; form: number | null }>(members: T[]): T | null {
  const inForm = members.filter((m) => m.slot !== null && m.form !== null);
  return inForm.sort((a, b) => b.form! - a.form! || a.slot! - b.slot!)[0] ?? null;
}

/**
 * Places the starters on the pitch. The best bettor chooses first and gets the
 * line that fits their card's style; later players fill what is left. Positions
 * only decide where a card stands, never how much it counts.
 */
export function formation<T extends { style: StyleId | null }>(starters: T[]): (T | null)[][] {
  const lines: (T | null)[][] = LINES.map(() => []);
  const free = (l: number) => lines[l].length < LINES[l];
  const waiting: T[] = [];
  for (const p of starters.slice(0, 11)) {
    if (p.style && free(HOME_LINE[p.style])) lines[HOME_LINE[p.style]].push(p);
    else waiting.push(p);
  }
  for (const p of waiting) {
    const line = NEXT[p.style ?? "playmaker"].find(free);
    if (line !== undefined) lines[line].push(p);
  }
  return lines.map((line, l) => [...line, ...Array<null>(LINES[l] - line.length).fill(null)]);
}
