import type { Challenge } from "@/app/actions/friends";

export interface Rival {
  username: string;
  won: number;
  lost: number;
  drawn: number;
  /** Challenges still to play or answer. */
  open: number;
}

/** Head-to-head records from friend bets, most-played rival first. */
export function rivalsFrom(challenges: Challenge[]): Rival[] {
  const map = new Map<string, Rival>();
  for (const c of challenges) {
    const r = map.get(c.opponentName) ?? { username: c.opponentName, won: 0, lost: 0, drawn: 0, open: 0 };
    if (c.result === "won") r.won++;
    else if (c.result === "lost") r.lost++;
    else if (c.result === "draw") r.drawn++;
    else if (c.status === "pending" || c.status === "accepted") r.open++;
    map.set(c.opponentName, r);
  }
  return [...map.values()].sort((a, b) => b.won + b.lost + b.drawn + b.open - (a.won + a.lost + a.drawn + a.open) || a.username.localeCompare(b.username));
}
