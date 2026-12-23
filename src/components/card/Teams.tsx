"use client";

import { useState, type FormEvent } from "react";
import { addTeam, switchTeam, type CardResult, type MyCard } from "@/app/actions/card";
import { inputClass } from "@/components/AuthForm";
import { Icon } from "@/components/icons";
import { TEAM_NAME_MAX } from "@/lib/card/details";
import { RANKS } from "@/lib/card/ranks";
import { COLOURS } from "@/lib/card/shop";
import { Jersey } from "./Jersey";

const MAX_TEAMS = 5;

/** The player's own teams. Each has its own kit; the card and its stats stay the same. */
export function Teams({ card, reload }: { card: MyCard; reload: () => Promise<void> }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<CardResult>) {
    setError(null);
    setBusy(true);
    try {
      const r = await action();
      if (!r.ok) return setError(r.error);
      setAdding(false);
      setName("");
      await reload();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8">
      <h2 className="text-title font-semibold">Your teams</h2>
      <p className="mt-0.5 text-caption text-text-secondary">Each team has its own kit. Your stats and world rank stay the same.</p>
      <ul className="mt-2 divide-y divide-hairline border-b border-hairline">
        {card.teams.map((t) => {
          const active = t.id === card.activeTeam;
          const c = COLOURS.find((x) => x.id === t.colour) ?? COLOURS[0];
          return (
            <li key={t.id}>
              <button type="button" disabled={busy || active} aria-pressed={active} onClick={() => void run(() => switchTeam(t.id))} className="flex min-h-15 w-full items-center gap-3.5 py-2 text-left">
                <span className="w-10 shrink-0">
                  <Jersey main={c.main} trim={c.trim ?? RANKS[card.standing.rank].light} ink={c.ink} pattern={t.jersey} />
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
                {active ? <Icon name="check" size={20} /> : <span className="text-caption text-text-secondary">Switch</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-caption text-loss" role="alert">{error}</p>}
      {adding ? (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(() => addTeam(name));
          }}
        >
          <input aria-label="New team name" placeholder="Team name" className={inputClass} value={name} maxLength={TEAM_NAME_MAX} autoComplete="off" autoFocus onChange={(e) => setName(e.target.value)} />
          <button type="submit" disabled={busy} className="pressable h-12 shrink-0 rounded-full bg-text px-5 font-semibold text-bg disabled:opacity-50">
            Create
          </button>
        </form>
      ) : (
        card.teams.length < MAX_TEAMS && (
          <button type="button" onClick={() => setAdding(true)} className="mt-1 flex h-12 items-center gap-2 font-semibold">
            <Icon name="plus" size={18} /> New team
          </button>
        )
      )}
    </section>
  );
}
