"use client";

import { useState, type FormEvent } from "react";
import { answerBattle, challengeTeam, type Battle, type MySquad, type SquadResult } from "@/app/actions/squad";
import { inputClass } from "@/components/AuthForm";

const LABEL: Record<Battle["state"], string> = { pending: "Waiting", ready: "Ready", live: "Live", won: "Won", lost: "Lost", drawn: "Drawn" };
const TONE: Record<Battle["state"], string> = { pending: "text-text-tertiary", ready: "text-text-secondary", live: "text-live", won: "text-win", lost: "text-loss", drawn: "text-text-secondary" };

/** Your eleven against a friend's in one gameweek. No coins at stake. */
export function Battles({ battles, open, reload }: { battles: Battle[]; open: MySquad["open"]; reload: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<SquadResult>) {
    setBusy(true);
    setError(null);
    try {
      const r = await action();
      if (!r.ok) return setError(r.error);
      setName("");
      await reload();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const count = (s: Battle["state"]) => battles.filter((b) => b.state === s).length;
  const played = count("won") + count("lost") + count("drawn");

  return (
    <section>
      {open && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(() => challengeTeam(name));
          }}
        >
          <h3 className="text-title font-semibold">Challenge a friend&apos;s team</h3>
          <p className="mt-0.5 text-caption text-text-secondary">Whose eleven scores more in gameweek {open.number}? It&apos;s free, only pride is at stake.</p>
          <div className="mt-3 flex gap-2">
            <input aria-label="Friend's username" placeholder="@username" className={inputClass} value={name} maxLength={21} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => setName(e.target.value.toLowerCase())} />
            <button type="submit" disabled={busy || !name.trim()} className="pressable h-12 shrink-0 rounded-full bg-accent px-5 font-semibold text-on-accent disabled:opacity-50">
              Challenge
            </button>
          </div>
        </form>
      )}
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}

      {battles.length === 0 ? (
        <p className="py-12 text-center text-caption text-text-secondary">No battles yet.</p>
      ) : (
        <>
          <div className="mt-7 flex items-baseline justify-between">
            <h3 className="text-body font-semibold">Your battles</h3>
            {played > 0 && (
              <span className="tabular text-caption text-text-secondary">
                {count("won")} won · {count("drawn")} drawn · {count("lost")} lost
              </span>
            )}
          </div>
          <ul className="mt-1 divide-y divide-hairline">
            {battles.map((b) => (
              <li key={b.id} className="flex min-h-15 items-center gap-3 py-2.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-hairline-strong text-body font-bold uppercase">{b.opponent.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{b.opponent}</span>
                  <span className="block text-caption text-text-secondary">Gameweek {b.gameweek}</span>
                </span>
                {b.state === "pending" && !b.iChallenged ? (
                  <span className="flex gap-2">
                    <button type="button" disabled={busy} onClick={() => void run(() => answerBattle(b.id, false))} className="pressable h-9 rounded-full border border-hairline-strong px-3.5 text-caption font-semibold">
                      Decline
                    </button>
                    <button type="button" disabled={busy} onClick={() => void run(() => answerBattle(b.id, true))} className="pressable h-9 rounded-full bg-accent px-3.5 text-caption font-semibold text-on-accent">
                      Accept
                    </button>
                  </span>
                ) : (
                  <span className="text-right">
                    {b.myPoints !== null && b.theirPoints !== null && (
                      <span className="tabular block text-title font-semibold">
                        {b.myPoints} – {b.theirPoints}
                      </span>
                    )}
                    <span className={`text-caption font-semibold ${TONE[b.state]}`}>{LABEL[b.state]}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
