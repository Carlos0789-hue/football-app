/** The invite reward. The database applies the same rules in check_invite_reward (0006). */
export const INVITE_REWARD = 200;
export const INVITE_BETS = 5;
export const INVITE_DAYS = 7;
export const INVITE_CAP = 20;

/** The page a friend lands on. It also carries the picture that chats show under the link. */
export const invitePath = (username: string) => `/join/${username}`;
export const joinHref = (username: string | null) => (username ? `/signup?ref=${username}` : "/signup");

export type InviteState = { kind: "rewarded" } | { kind: "playing"; bets: number; daysLeft: number } | { kind: "ended" };

/** Where an invited friend stands on the way to the inviter's reward. */
export function inviteState(joinedAt: number, bets: number, rewarded: boolean, now: number): InviteState {
  if (rewarded) return { kind: "rewarded" };
  const left = joinedAt + INVITE_DAYS * 86_400_000 - now;
  // Bets placed in time can still finish after the week is over; that rare case shows as ended until it pays.
  if (left <= 0) return { kind: "ended" };
  return { kind: "playing", bets: Math.min(bets, INVITE_BETS), daysLeft: Math.ceil(left / 86_400_000) };
}
