"use client";

import { NEW_ACCOUNT_LIMIT } from "@/lib/limits";
import Link from "next/link";
import { useState } from "react";
import { createChallenge, type ChallengeError } from "@/app/actions/friends";
import type { Club } from "@/lib/data/competitions";
import { coins } from "@/lib/format";
import { useStore } from "@/state/store";
import { Icon } from "./icons";
import { Kit } from "./Kit";
import { inputClass } from "./AuthForm";
import { useShareInvite } from "./invite/useShareInvite";

const ERRORS: Record<ChallengeError, string> = {
  not_signed_in: "Sign in to challenge friends.",
  unknown_match: "This match isn't available.",
  kicked_off: "This match has already started.",
  unknown_user: "No player with that username.",
  self_challenge: "You can't challenge yourself.",
  stake_too_low: "The minimum stake is 10 coins.",
  insufficient_funds: "You don't have enough coins.",
  daily_limit: "That's over your daily stake limit.",
  new_account_limit: NEW_ACCOUNT_LIMIT,
  on_break: "You're taking a break from staking. It ends on its own.",
  not_pending: "This challenge is no longer open.",
  server_error: "Something went wrong. Your coins are safe; try again.",
};

/** Challenge a friend on this match: pick a side, name a friend, set the stake. Winner takes the pot. */
export function ChallengeButton({ matchId, home, away }: { matchId: string; home: Club; away: Club }) {
  const { mode, refresh } = useStore();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<"1" | "2" | null>(null);
  const [friend, setFriend] = useState("");
  const [stake, setStake] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const invite = useShareInvite();

  const close = () => {
    setOpen(false);
    setSent(false);
    setError(null);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="pressable mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-body font-semibold text-on-accent">
        <Icon name="users" size={18} /> Challenge a friend
      </button>
      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Challenge a friend">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={close} />
          <div className="sheet-in relative w-full max-w-[560px] rounded-t-[var(--radius-lg)] border-t border-hairline-strong bg-surface px-5 pt-3 text-left" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-hairline-strong" />
            {mode !== "account" ? (
              <div className="py-6 text-center">
                <p className="text-title font-semibold">Sign in to challenge friends</p>
                <p className="mt-1 text-caption text-text-secondary">Friend bets use your real coin balance.</p>
                <Link href="/signup" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
                  Create account
                </Link>
              </div>
            ) : sent ? (
              <div className="animate-rise py-6 text-center">
                <p className="text-title font-semibold">Challenge sent</p>
                <p className="mt-1 text-caption text-text-secondary">
                  @{friend.trim().toLowerCase()} has until kick-off to accept. If they don&apos;t, your {coins(stake)} coins come back.
                </p>
                <button type="button" onClick={close} className="pressable mt-5 h-11 rounded-full border border-hairline-strong px-6 text-body font-semibold">
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!pick) return setError("Pick the team you're backing.");
                  if (!friend.trim()) return setError("Enter your friend's username.");
                  setBusy(true);
                  const r = await createChallenge(matchId, friend.trim().replace(/^@/, ""), pick, stake);
                  setBusy(false);
                  if (!r.ok) return setError(ERRORS[r.error]);
                  void refresh();
                  setSent(true);
                }}
              >
                <h2 className="text-title font-semibold">Challenge a friend</h2>
                <p className="mt-1 text-caption text-text-secondary">You both stake the same coins. Winner takes the pot; a draw burns both stakes.</p>
                <p className="mt-5 mb-2 text-caption font-medium text-text-secondary">Your team</p>
                <div className="grid grid-cols-2 gap-2">
                  {([["1", home], ["2", away]] as const).map(([side, club]) => (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={pick === side}
                      onClick={() => { setPick(side); setError(null); }}
                      className={`pressable flex h-14 items-center gap-3 rounded-[var(--radius-md)] px-4 ${pick === side ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong"}`}
                    >
                      <Kit club={club} size={24} />
                      <span className="truncate text-body font-semibold">{club.name}</span>
                    </button>
                  ))}
                </div>
                <label className="mt-4 block">
                  <span className="mb-1.5 block text-caption font-medium text-text-secondary">Friend&apos;s username</span>
                  <input className={inputClass} placeholder="@username" autoCapitalize="none" spellCheck={false} value={friend} onChange={(e) => { setFriend(e.target.value.toLowerCase()); setError(null); }} />
                </label>
                <button
                  type="button"
                  onClick={() => void invite.share(`${home.name} against ${away.name}: ${pick ? `I'm backing ${pick === "1" ? home.name : away.name}. ` : ""}Take me on at Futero. We play for coins, never real money.`)}
                  className="mt-1 flex h-11 items-center gap-1.5 text-caption text-text-secondary"
                >
                  {invite.note ?? <>Not on Futero yet? <span className="font-semibold text-text underline underline-offset-2">Send an invite for this match</span></>}
                </button>
                <p className="mt-1 mb-2 text-caption font-medium text-text-secondary">Stake each</p>
                <div className="flex gap-2">
                  {[50, 100, 250, 500].map((q) => (
                    <button key={q} type="button" onClick={() => setStake(q)} className={`pressable tabular h-9 flex-1 rounded-full text-caption font-semibold ${stake === q ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
                      {q}
                    </button>
                  ))}
                </div>
                {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
                <button type="submit" disabled={busy} className="pressable mt-5 h-12 w-full rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60">
                  {busy ? "Sending…" : `Send challenge · pot ${coins(stake * 2)}`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
