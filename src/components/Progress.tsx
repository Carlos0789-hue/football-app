"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { claimTask, loadProgress, type Progress as ProgressData, type TaskView } from "@/app/actions/progress";
import { dayKey } from "@/lib/data/legs";
import { coins } from "@/lib/format";
import { dailyTasks } from "@/lib/progress/tasks";
import { useStore } from "@/state/store";
import { CoinMark, Icon } from "./icons";

/** Home: level bar and today's three tasks. */
export function Progress() {
  const { mode, bets, refresh } = useStore();
  const [data, setData] = useState<ProgressData | null>(null);
  const [preview, setPreview] = useState<TaskView[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const betCount = bets.length;
  const settledCount = bets.filter((b) => b.status !== "open").length;

  useEffect(() => {
    if (mode !== "practice") return;
    // Signed out: show today's tasks so people see what they could earn.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the day is only known in the browser
    setPreview(dailyTasks(dayKey(Date.now())).map((t) => ({ id: t.id, title: t.title, coins: t.coins, xp: t.xp, target: t.target, progress: 0, claimed: false })));
  }, [mode]);

  useEffect(() => {
    if (mode !== "account") return;
    let live = true;
    loadProgress()
      .then((p) => {
        if (!live || !p) return;
        setData(p);
        if (p.levelCoins > 0) {
          setToast(`Level ${p.level}! +${coins(p.levelCoins)} coins`);
          void refresh();
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [mode, betCount, settledCount, refresh]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  async function claim(id: string) {
    setClaiming(id);
    const res = await claimTask(id).catch(() => null);
    setClaiming(null);
    if (!res?.ok) return;
    const task = res.progress.tasks.find((t) => t.id === id);
    setData(res.progress);
    setToast(res.progress.levelCoins > 0 ? `Level ${res.progress.level}! +${coins((task?.coins ?? 0) + res.progress.levelCoins)} coins` : `+${coins(task?.coins ?? 0)} coins · +${task?.xp ?? 0} XP`);
    void refresh();
  }

  const level = data?.level ?? 1;
  const into = data?.into ?? 0;
  const need = data?.need ?? 100;
  const pct = need ? Math.max(2, Math.round((into / need) * 100)) : 100;
  const tasks = data?.tasks ?? preview;
  const done = tasks.filter((t) => t.claimed).length;

  return (
    <section aria-label="Your level and tasks">
      <div className="flex items-baseline justify-between">
        <p className="text-title font-semibold">Level {level}</p>
        <p className="tabular text-caption text-text-secondary">{need ? `${coins(into)} / ${coins(need)} XP` : "Max level"}</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
        <div className="h-full rounded-full bg-text transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>

      <Link href="/season" className="pressable mt-3 flex items-center justify-between rounded-[var(--radius-sm)] border border-hairline px-3.5 py-2.5 text-caption">
        <span className="inline-flex items-center gap-2 font-semibold">
          <Icon name="trophy" size={15} className="text-gold" /> Season pass
        </span>
        <span className="inline-flex items-center gap-0.5 text-text-secondary">
          Rewards every tier <Icon name="chevronRight" size={14} />
        </span>
      </Link>

      {tasks.length > 0 && (
        <div className="mt-5">
          <div className="mb-1 flex items-baseline justify-between">
            <h2 className="text-body font-semibold">Today&apos;s tasks</h2>
            <span className="tabular text-caption text-text-tertiary">{mode === "account" ? `${done}/3 done` : "New every day"}</span>
          </div>
          <ul className="divide-y divide-hairline">
            {tasks.map((t) => {
              const ready = !t.claimed && t.progress >= t.target;
              return (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${t.claimed ? "border-win bg-win text-bg" : "border-hairline-strong text-text-tertiary"}`}>
                    {t.claimed ? <Icon name="check" size={14} /> : <span className="tabular text-micro font-semibold">{t.target > 1 && t.target <= 10 ? `${t.progress}/${t.target}` : ""}</span>}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-body ${t.claimed ? "text-text-secondary line-through decoration-hairline-strong" : "font-medium"}`}>{t.title}</p>
                    {t.target > 10 && !t.claimed && (
                      <p className="tabular text-micro text-text-tertiary">
                        {coins(t.progress)} / {coins(t.target)}
                      </p>
                    )}
                  </div>
                  {ready ? (
                    <button type="button" disabled={claiming === t.id} onClick={() => claim(t.id)} className="pressable h-8 shrink-0 rounded-full bg-text px-3.5 text-caption font-semibold text-bg disabled:opacity-60">
                      Claim
                    </button>
                  ) : (
                    <span className="tabular inline-flex shrink-0 items-center gap-1 text-caption text-text-secondary">
                      <CoinMark size={13} />
                      {t.coins}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {mode === "practice" && (
            <p className="mt-1 text-caption text-text-secondary">
              <Link href="/signup" className="font-semibold text-text underline underline-offset-2">
                Create an account
              </Link>{" "}
              to earn coins and XP from tasks.
            </p>
          )}
        </div>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-5">
        {toast && <p className="animate-rise rounded-full bg-text px-4 py-2 text-caption font-semibold text-bg shadow-lg">{toast}</p>}
      </div>
    </section>
  );
}
