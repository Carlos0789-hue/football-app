import { NEW_ACCOUNT_LIMIT } from "@/lib/limits";
/** What the database refuses, in the player's words. */
const TEXT: Record<string, string> = {
  not_signed_in: "Sign in first.",
  needs_club: "This is part of Futero Club.",
  target_needs_club: "Only a Futero Club member can lead a clan.",
  club_closed: "Futero Club isn't free any more.",
  name_taken: "Another clan has that name.",
  no_clan: "This clan no longer exists.",
  clan_full: "This clan is full.",
  clan_limit: "You can be in 2 clans. Futero Club members have no limit.",
  already_member: "Already in the clan.",
  not_member: "Only for members of this clan.",
  not_allowed: "Only clan leaders can do that.",
  removed: "You were removed from this clan. A leader has to invite you back.",
  unknown_user: "No player with that username.",
  too_many_invites: "Too many open invites. Wait for some answers first.",
  not_pending: "This request was already answered.",
  owner_must_transfer: "Hand the clan to another Club member first, or delete it.",
  too_fast: "Slow down a little.",
  no_message: "That message is gone.",
  pot_open: "Your clan already has an open pot.",
  pot_closed: "This pot is closed.",
  pot_running: "The clan pot is being played. Try again after the match.",
  war_running: "A Clan War is being played. Try again when it's over.",
  already_in: "You're already in this pot.",
  bad_stake: "Choose a stake between the pot's minimum and 1,000 coins.",
  kicked_off: "The match has started.",
  insufficient_funds: "You don't have enough coins.",
  daily_limit: "That's over your daily stake limit.",
  new_account_limit: NEW_ACCOUNT_LIMIT,
  on_break: "You're taking a break from staking. It ends on its own.",
  already_entered: "Your clan is already in this war.",
  war_started: "This war has started. You can enter the next one.",
  insufficient_gems: "You don't have enough gems.",
  item_done: "This is already finished. Your gems stay with you.",
  bundle_owned: "The clan already has this bundle. Your gems stay with you.",
  stage_locked: "Finish the stage before this one first.",
  bad_amount: "Chip in at least 10 gems.",
  not_owned: "The clan doesn't have this yet.",
  too_many_picks: "You can have 5 war picks.",
};

/** Longer codes first, so "target_needs_club" isn't read as "needs_club". */
const CODES = Object.keys(TEXT).sort((a, b) => b.length - a.length);

export function clanError(message: string): string {
  const code = CODES.find((c) => message.includes(c));
  return code ? TEXT[code] : "Something went wrong. Try again.";
}
