"use client";

import { useCallback, useEffect, useState } from "react";
import { setStakeLimit, takeBreak } from "@/app/actions/limits";
import { coins } from "@/lib/format";
import { BREAK_DAYS, STAKE_LIMITS } from "@/lib/limits";
import { createClient } from "@/lib/supabase/client";

interface Limits {
  daily_stake_limit: number;
  pending_stake_limit: number | null;
  pending_limit_at: string | null;
  break_until: string | null;
  staked_today: number;
}

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Profile: daily stake limit and take-a-break. */
export function PlayLimits() {
  const [limits, setLimits] = useState<Limits | null>(null);
  const [confirmBreak, setConfirmBreak] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await createClient().rpc("my_limits");
    setLimits((data as Limits[] | null)?.[0] ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the database
    void load();
  }, [load]);

  if (!limits) return null;

  async function changeLimit(value: number) {
    setBusy(true);
    const res = await setStakeLimit(value).catch(() => ({ ok: false as const }));
    setBusy(false);
    if (!res.ok) return setNote("Couldn't change your limit. Please try again.");
    setNote(res.when === "now" ? `Your daily limit is now ${coins(value)} coins.` : `Your new limit of ${coins(value)} coins starts in 24 hours.`);
    await load();
  }

  async function startBreak(days: number) {
    setBusy(true);
    const res = await takeBreak(days).catch(() => ({ ok: false as const }));
    setBusy(false);
    setConfirmBreak(null);
    if (!res.ok) return setNote("Couldn't start your break. Please try again.");
    setNote(null);
    await load();
  }

  const used = Math.min(100, Math.round((limits.staked_today / limits.daily_stake_limit) * 100));

  return (
    <section className="mt-8">
      <h2 className="text-title font-semibold">Play limits</h2>
      <p className="mt-1 text-caption text-text-secondary">Lowering your limit works at once. Raising it takes 24 hours.</p>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-caption">
          <span className="text-text-secondary">Staked in the last 24 hours</span>
          <span className="tabular font-semibold">
            {coins(limits.staked_today)} / {coins(limits.daily_stake_limit)}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
          <div className="h-full rounded-full bg-text" style={{ width: `${Math.max(used, 1)}%` }} />
        </div>
      </div>

      <label htmlFor="stake-limit" className="mt-4 flex items-center justify-between text-body">
        <span className="text-text-secondary">Daily stake limit</span>
        <select
          id="stake-limit"
          disabled={busy}
          value={limits.pending_stake_limit ?? limits.daily_stake_limit}
          onChange={(e) => changeLimit(Number(e.target.value))}
          className="h-9 rounded-[var(--radius-sm)] border border-hairline bg-transparent px-2 text-body font-semibold"
        >
          {STAKE_LIMITS.map((v) => (
            <option key={v} value={v}>
              {coins(v)} coins
            </option>
          ))}
        </select>
      </label>
      {limits.pending_stake_limit && limits.pending_limit_at && (
        <p className="mt-1 text-caption text-text-tertiary">
          {coins(limits.pending_stake_limit)} coins from {when(limits.pending_limit_at)}. Until then {coins(limits.daily_stake_limit)}.
        </p>
      )}

      <div className="mt-6 border-t border-hairline pt-4">
        <p className="text-body font-medium">Take a break</p>
        {limits.break_until ? (
          <p className="mt-1 text-caption text-text-secondary">You&apos;re on a break until {when(limits.break_until)}. You can still look around, but you can&apos;t stake coins.</p>
        ) : confirmBreak ? (
          <div className="mt-2">
            <p className="text-caption text-text-secondary">
              You won&apos;t be able to stake coins for {confirmBreak === 1 ? "24 hours" : `${confirmBreak} days`}. This can&apos;t be undone early.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => startBreak(confirmBreak)} className="pressable h-10 flex-1 rounded-full bg-accent text-caption font-semibold text-on-accent">
                Start break
              </button>
              <button type="button" onClick={() => setConfirmBreak(null)} className="pressable h-10 flex-1 rounded-full border border-hairline-strong text-caption font-semibold">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex gap-2">
            {BREAK_DAYS.map((d) => (
              <button key={d} type="button" onClick={() => setConfirmBreak(d)} className="pressable h-9 flex-1 rounded-full border border-hairline-strong text-caption font-semibold">
                {d === 1 ? "24 hours" : `${d} days`}
              </button>
            ))}
          </div>
        )}
      </div>
      {note && <p className="mt-3 text-caption text-text-secondary" role="status">{note}</p>}
    </section>
  );
}
