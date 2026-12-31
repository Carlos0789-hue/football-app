"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { maxWin, potentialReturn, totalOdds } from "@/lib/engine/bets";
import { MIN_STAKE } from "@/lib/engine/config";
import { coins, odds } from "@/lib/format";
import { PLACE_ERROR_TEXT, useStore, type SlipLeg } from "@/state/store";
import { CoinMark, Icon } from "./icons";

const QUICK = [50, 100, 250, 500];

/**
 * The slip lives above the tab bar. Collapsed it is one quiet line; it only
 * opens when the user asks, so it never covers a screen they are reading.
 */
export function BetSlip() {
  const { slip, remove, clearSlip, place, balance, mode, betsToday, betLimit, wonToday, winCap } = useStore();
  const betsLeft = Math.max(0, betLimit - betsToday);
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [stake, setStake] = useState(100);
  const [done, setDone] = useState<{ stake: number; legs: SlipLeg[]; potential: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Close the sheet when the user moves to another screen.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOpen(false), [path]);

  if (path.startsWith("/legal")) return null;
  // Chats and clan pages have their own bar at the bottom; the slip would cover the message field.
  if (path.startsWith("/community/clans/") || path.startsWith("/community/chat/")) return null;

  if (done && open) {
    return (
      <Sheet onClose={() => { setOpen(false); setDone(null); }}>
        <div className="animate-rise flex flex-col items-center gap-3 py-6 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-win/15 text-win">
            <Icon name="check" size={26} />
          </span>
          <p className="text-title font-semibold">Bet placed</p>
          <p className="text-caption text-text-secondary">
            {coins(done.stake)} coins on {done.legs.length === 1 ? done.legs[0].label : `a ${done.legs.length}-pick combo`}. Potential return{" "}
            <span className="tabular font-semibold text-text">{coins(done.potential)}</span>.
          </p>
          <div className="mt-2 flex w-full gap-2">
            <button type="button" className="pressable h-12 flex-1 rounded-full border border-hairline-strong text-body font-semibold" onClick={() => { setOpen(false); setDone(null); }}>
              Keep browsing
            </button>
            <Link href="/bets" className="pressable grid h-12 flex-1 place-items-center rounded-full bg-accent text-body font-semibold text-on-accent" onClick={() => setDone(null)}>
              My Bets
            </Link>
          </div>
        </div>
      </Sheet>
    );
  }

  if (slip.length === 0) return null;

  const total = totalOdds(slip);
  const cap = maxWin({ legs: slip });
  const ret = potentialReturn({ stake: Math.max(0, stake), legs: slip });
  const capped = Math.floor(stake * total) > cap;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pressable animate-rise fixed inset-x-3 z-30 mx-auto flex h-14 max-w-[536px] items-center gap-3 rounded-[var(--radius-md)] bg-accent px-4 text-on-accent shadow-[0_8px_30px_rgb(0_0_0/0.45)]"
        style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      >
        <span className="tabular grid h-7 min-w-7 place-items-center rounded-full bg-bg px-1.5 text-caption font-bold text-text">{slip.length}</span>
        <span className="text-body font-semibold">{slip.length === 1 ? "Single" : `Combo · ${slip.length} picks`}</span>
        <span className="tabular ml-auto text-body font-semibold">{odds(total)}</span>
        <Icon name="chevronRight" size={18} />
      </button>
    );
  }

  return (
    <Sheet onClose={() => setOpen(false)}>
      <div className="flex items-center justify-between pb-3">
        <h2 className="text-title font-semibold">{slip.length === 1 ? "Single" : `Combo · ${slip.length} picks`}</h2>
        <button type="button" onClick={clearSlip} className="text-caption font-medium text-text-secondary hover:text-text">
          Clear all
        </button>
      </div>

      <ul className="max-h-[38vh] overflow-y-auto border-y border-hairline">
        {slip.map((l) => (
          <li key={l.selectionId} className="flex items-center gap-3 border-b border-hairline py-3 last:border-b-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-semibold">{l.label}</p>
              <p className="truncate text-caption text-text-secondary">
                {l.marketName} · {l.matchLabel}
              </p>
            </div>
            <span className="tabular text-body font-semibold">{odds(l.odds)}</span>
            <button type="button" onClick={() => remove(l.selectionId)} aria-label={`Remove ${l.label}`} className="grid h-8 w-8 place-items-center rounded-full text-text-tertiary hover:text-text">
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ul>

      <div className="pt-4">
        <label className="flex items-center gap-3">
          <span className="text-caption text-text-secondary">Stake</span>
          <span className="ml-auto inline-flex h-11 items-center gap-2 rounded-[var(--radius-sm)] bg-surface-raised px-3">
            <CoinMark />
            <input
              inputMode="numeric"
              value={stake === 0 ? "" : String(stake)}
              onChange={(e) => {
                setError(null);
                setStake(Number(e.target.value.replace(/\D/g, "").slice(0, 6)) || 0);
              }}
              className="tabular w-20 bg-transparent text-right text-title font-semibold outline-none"
              aria-label="Stake in coins"
            />
          </span>
        </label>
        <div className="mt-3 flex gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => { setError(null); setStake(q); }}
              className={`pressable tabular h-9 flex-1 rounded-full text-caption font-semibold ${stake === q ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}
            >
              {q}
            </button>
          ))}
          <button type="button" onClick={() => setStake(Math.max(MIN_STAKE, balance))} className="pressable h-9 flex-1 rounded-full border border-hairline-strong text-caption font-semibold text-text-secondary">
            Max
          </button>
        </div>

        <dl className="mt-4 space-y-1.5 text-caption">
          <div className="flex justify-between text-text-secondary">
            <dt>Total odds</dt>
            <dd className="tabular font-semibold text-text">{odds(total)}</dd>
          </div>
          <div className="flex justify-between text-text-secondary">
            <dt>Potential return</dt>
            <dd className="tabular text-title font-semibold text-text">{coins(ret)}</dd>
          </div>
          {capped && <p className="text-text-tertiary">Capped at the {coins(cap)} coin maximum win for this match.</p>}
        </dl>

        {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}

        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const r = await place(stake);
            setBusy(false);
            if (typeof r === "string") {
              setError(PLACE_ERROR_TEXT[r]);
              navigator.vibrate?.([10, 40, 10]);
              return;
            }
            navigator.vibrate?.(15);
            setDone(r);
          }}
          className="pressable mt-4 flex h-13 w-full items-center justify-center rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60"
        >
          {busy ? "Placing…" : `Place bet · ${coins(stake)}`}
        </button>
        {mode === "account" && ret > Math.max(stake, winCap - wonToday) && (
          <p className="mt-3 rounded-[var(--radius-sm)] border border-hairline px-3.5 py-2.5 text-caption text-text-secondary" role="note">
            Wins are capped at {coins(winCap)} coins a day. You have {coins(Math.max(0, winCap - wonToday))} left today, so if this settles today it pays {coins(Math.max(stake, winCap - wonToday))}.
          </p>
        )}
        <p className="tabular mt-2 text-center text-caption text-text-secondary">
          {betsLeft > 0 ? `${betsLeft} of ${betLimit} bets left today` : "No bets left today. New bets open at midnight."}
        </p>
        <p className="mt-3 text-center text-micro text-text-tertiary">
          {mode === "account" ? "Coins only. They can never be bought or cashed out." : (
            <>Practice coins. <Link href="/signup" className="text-text underline">Create an account</Link> to keep your bets and climb the leaderboard.</>
          )}
        </p>
      </div>
    </Sheet>
  );
}

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Bet slip">
      <button type="button" aria-label="Close slip" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-in relative w-full max-w-[560px] rounded-t-[var(--radius-lg)] border-t border-hairline-strong bg-surface px-5 pt-3" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-hairline-strong" />
        {children}
      </div>
    </div>
  );
}
