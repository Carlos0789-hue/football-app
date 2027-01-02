/** The invite reward, paid after the friend's first finished bet. The database holds the rules in check_invite_reward (0026). */
export const INVITE_REWARD = 200;
export const INVITE_CAP = 20;

/** The page a friend lands on. It also carries the picture that chats show under the link. */
export const invitePath = (username: string) => `/join/${username}`;
export const joinHref = (username: string | null) => (username ? `/signup?ref=${username}` : "/signup");

/** Where an invited friend stands: no finished bet yet, one finished but not (yet) paid, or paid. */
export type InviteState = "waiting" | "checking" | "rewarded";
