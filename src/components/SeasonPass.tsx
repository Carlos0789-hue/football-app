"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { claimPass, loadPass, type PassView } from "@/app/actions/season";
import { coins } from "@/lib/format";
import { clubReward, daysLeft, freeReward, seasonName, seasonOf, TIERS, type PassReward } from "@/lib/season/pass";
import { useStore } from "@/state/store";
import { CoinMark, Icon } from "./icons";

export function SeasonPass() {
  const { mode, refresh } = useStore();
  const [pass, setPass] = useState<PassView | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [season, setSeason] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the date is only known in the browser
    setLeft(daysLeft(Date.now()));
    setSeason(seasonOf(Date.now()));
    if (mode !== "account") return;
    loadPass().then(setPass).catch(() => {});
  }, [mode]);

  async function claim(track: "free" | "club", tier: number) {
    setBusy(`${track}${tier}`);
    const r = await claimPass(track, tier).catch(() => null);
    setBusy(null);
    if (!r?.ok) return setNote(r && r.error === "needs_club" ? "The Club track comes with Futero Club." : "Couldn't claim that. Try again.");
    setPass(r.pass);
    setNote(r.coins ? `+${coins(r.coins)} coins` : "Added to your collection");
    if (r.coins) void refresh();
  }

  const tier = pass?.tier ?? 0;
  const into = pass ? pass.seasonXp - tier * pass.xpPerTier : 0;
  const pct = tier >= TIERS ? 100 : Math.round((into / (pass?.xpPerTier ?? 150)) * 100);

  return (
    <div className="mx-auto max-w-[560px] px-5 pt-5">
      <p className="text-caption text-text-tertiary">{season ? seasonName(season) : "This"} season{left ? ` · ${left} ${left === 1 ? "day" : "days"} left` : ""}</p>
      <div className="mt-1 flex items-baseline justify-between">
        <h2 className="text-heading font-semibold">Tier {tier}<span className="text-text-tertiary"> / {TIERS}</span></h2>
        {pass && tier < TIERS && <span className="tabular text-caption text-text-secondary">{into} / {pass.xpPerTier} XP</span>}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
        <div className="h-full rounded-full bg-gold transition-[width] duration-700" style={{ width: `${Math.max(2, pct)}%` }} />
      </div>
      <p className="mt-2 text-caption text-text-secondary">Earn season XP from bets, friend challenges and daily tasks. Everything resets at the start of next month; what you claim is yours to keep.</p>
      {mode === "practice" && (
        <p className="mt-3 text-caption text-text-secondary">
          <Link href="/signup" className="font-semibold text-text underline underline-offset-2">Create an account</Link> to earn pass rewards.
        </p>
      )}
      {note && <p className="mt-3 text-caption font-semibold" role="status">{note}</p>}

      <div className="mt-6 grid grid-cols-[2.5rem_1fr_1fr] gap-x-3 border-b border-hairline pb-2 text-micro font-semibold uppercase tracking-wide text-text-tertiary">
        <span>Tier</span>
        <span>Free</span>
        <span className="inline-flex items-center gap-1">Club {!pass?.club && <Icon name="bolt" size={11} />}</span>
      </div>
      <ol className="divide-y divide-hairline">
        {Array.from({ length: TIERS }, (_, i) => i + 1).map((t) => {
          const reached = t <= tier;
          return (
            <li key={t} className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-x-3 py-2.5">
              <span className={`tabular grid h-7 w-7 place-items-center rounded-full text-caption font-bold ${reached ? "bg-gold text-bg" : "border border-hairline-strong text-text-tertiary"}`}>{t}</span>
              <Reward r={freeReward(t)} reached={reached} claimed={!!pass?.claimed.free.includes(t)} busy={busy === `free${t}`} onClaim={() => claim("free", t)} canClaim={mode === "account"} />
              <Reward r={clubReward(t)} reached={reached} claimed={!!pass?.claimed.club.includes(t)} busy={busy === `club${t}`} onClaim={() => claim("club", t)} canClaim={!!pass?.club} locked={!pass?.club} />
            </li>
          );
        })}
      </ol>
      {!pass?.club && <p className="mt-4 pb-6 text-caption text-text-tertiary">The Club track (looks only, never coins) unlocks with Futero Club, coming in spring.</p>}
    </div>
  );
}

function Reward({ r, reached, claimed, busy, onClaim, canClaim, locked }: { r: PassReward; reached: boolean; claimed: boolean; busy: boolean; onClaim: () => void; canClaim: boolean; locked?: boolean }) {
  const ready = reached && !claimed && canClaim;
  return (
    <div className={`flex min-w-0 items-center justify-between gap-2 ${locked ? "opacity-45" : ""}`}>
      <span className={`inline-flex min-w-0 items-center gap-1 truncate text-caption ${claimed ? "text-text-tertiary line-through" : reached ? "font-medium" : "text-text-secondary"}`}>
        {r.coins > 0 && <CoinMark size={12} />}
        {r.coins > 0 ? coins(r.coins) + (r.item ? " + badge" : "") : r.label}
      </span>
      {ready && (
        <button type="button" disabled={busy} onClick={onClaim} className="pressable h-7 shrink-0 rounded-full bg-accent px-2.5 text-micro font-semibold text-on-accent disabled:opacity-60">
          Claim
        </button>
      )}
      {claimed && <Icon name="check" size={14} className="shrink-0 text-win" />}
    </div>
  );
}
