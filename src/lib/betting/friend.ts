import type { FinalResult } from "../engine/rules";

export type FriendSettle = "1" | "2" | "draw" | "void";

/** How a friend bet ends, from the match result. */
export function friendOutcome(r: FinalResult): FriendSettle {
  if (r.status !== "finished") return "void";
  if (r.ft.home > r.ft.away) return "1";
  if (r.ft.home < r.ft.away) return "2";
  return "draw";
}
