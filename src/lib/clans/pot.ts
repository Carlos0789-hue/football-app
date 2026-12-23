import type { Outcome } from "./rules";

/** What a stake would pay if this outcome comes in now. Matches settle_clan_pot() apart from rounding. */
export function potShare(entries: { pick: Outcome; stake: number }[], pick: Outcome, stake: number): number {
  const total = entries.reduce((n, e) => n + e.stake, 0);
  const backing = entries.reduce((n, e) => n + (e.pick === pick ? e.stake : 0), 0);
  return backing ? Math.floor((total * stake) / backing) : 0;
}
