import { DEFAULT_DAILY_STAKE_LIMIT } from "./config";

/**
 * Coin wallet as an append-only ledger. The balance is always the sum of
 * entries, so coins can never appear or vanish without a recorded reason.
 * Coins are earned only: there is deliberately no "purchase" entry type.
 */
export type EntryKind =
  | "welcome"
  | "stake" // negative: coins locked on a bet
  | "payout" // positive: win, void refund or cash out
  | "friend_stake" // negative: stake on a friend bet
  | "friend_payout"
  | "task_reward"
  | "level_reward"
  | "invite_reward"
  | "ad_reward";

export interface Entry {
  id: string;
  kind: EntryKind;
  amount: number;
  /** Bet or friend bet id, task id, etc. Payouts must reference what they pay. */
  ref?: string;
  at: number;
}

export type WalletError = "insufficient_funds" | "daily_limit" | "bad_amount" | "duplicate_payout";

export function balance(entries: Entry[]): number {
  return entries.reduce((a, e) => a + e.amount, 0);
}

const DAY = 86_400_000;

/** Coins staked in the 24 hours before `now`. */
export function stakedToday(entries: Entry[], now: number): number {
  return -entries
    .filter((e) => (e.kind === "stake" || e.kind === "friend_stake") && now - e.at < DAY)
    .reduce((a, e) => a + e.amount, 0);
}

/** Check whether a stake can be taken from the wallet. */
export function canStake(entries: Entry[], amount: number, now: number, dailyLimit = DEFAULT_DAILY_STAKE_LIMIT): WalletError | null {
  if (!Number.isInteger(amount) || amount <= 0) return "bad_amount";
  if (balance(entries) < amount) return "insufficient_funds";
  if (stakedToday(entries, now) + amount > dailyLimit) return "daily_limit";
  return null;
}

/** A bet or friend bet can be paid out only once. */
export function canPayout(entries: Entry[], ref: string, amount: number): WalletError | null {
  if (!Number.isInteger(amount) || amount < 0) return "bad_amount";
  if (entries.some((e) => (e.kind === "payout" || e.kind === "friend_payout") && e.ref === ref)) return "duplicate_payout";
  return null;
}

/**
 * Friend bet between two users: both stake the same amount, the winner takes
 * the pot, a draw burns both stakes (agreed rule). Coins only move between the
 * two players, so the total in the system never grows.
 */
export type FriendOutcome = "a" | "b" | "draw" | "void";

export function friendPayouts(stake: number, outcome: FriendOutcome): { a: number; b: number } {
  switch (outcome) {
    case "a":
      return { a: stake * 2, b: 0 };
    case "b":
      return { a: 0, b: stake * 2 };
    case "draw":
      return { a: 0, b: 0 };
    case "void":
      return { a: stake, b: stake };
  }
}
