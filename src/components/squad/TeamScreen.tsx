"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { loadSquad, sampleSquad, startSquad, type SquadState } from "@/app/actions/squad";
import { START_BUDGET } from "@/lib/squad/config";
import { coins } from "@/lib/format";
import { useStore } from "@/state/store";
import { Pitch } from "./Pitch";
import { ReadyMade } from "./ReadyMade";
import { SquadView } from "./SquadView";
import { TeamJersey } from "./TeamJersey";

type State = { is: "loading" } | { is: "failed" } | SquadState;

const read = (): Promise<State> => loadSquad().catch(() => ({ is: "failed" }) as const);
const primary = "pressable inline-grid h-12 w-full place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent disabled:opacity-60";

export function TeamScreen() {
  const { refresh } = useStore();
  const [state, setState] = useState<State>({ is: "loading" });

  const reload = useCallback(async () => {
    const next = await read();
    // A failed refresh keeps the team that is already on screen.
    setState((s) => (next.is === "failed" && s.is === "ready" ? s : next));
    // The coin balance in the header may have changed too.
    void refresh();
  }, [refresh]);

  useEffect(() => {
    let gone = false;
    void read().then((s) => !gone && setState(s));
    return () => {
      gone = true;
    };
  }, []);

  if (state.is === "ready") return <SquadView squad={state.squad} reload={reload} />;
  if (state.is === "new") return (
      <TeamJersey value={state.team.jersey}>
        <Start teamName={state.team.name} onDone={reload} />
      </TeamJersey>
    );
  if (state.is === "loading") return <div className="mt-5 h-[460px] animate-pulse rounded-[var(--radius-lg)] bg-surface" role="status" aria-label="Loading your team" />;
  if (state.is === "failed")
    return (
      <div className="py-16 text-center">
        <p className="text-title font-semibold">We couldn&apos;t load your team</p>
        <p className="mt-1 text-caption text-text-secondary">Check your connection and try again.</p>
        <button type="button" onClick={() => void reload()} className={`${primary} mt-5 max-w-40`}>
          Try again
        </button>
      </div>
    );
  return (
    <Preview>
      {state.is === "no-team" ? (
        <Link href="/card" className={primary}>
          Create your team name and kit
        </Link>
      ) : (
        <>
          <Link href="/signup" className={primary}>
            Create an account
          </Link>
          <p className="mt-3 text-center text-caption text-text-secondary">
            Already playing?{" "}
            <Link href="/login" className="font-semibold text-text">
              Sign in
            </Link>
          </p>
        </>
      )}
    </Preview>
  );
}

const STEPS = [
  ["Pick your eleven", `Everyone starts with a free ${coins(START_BUDGET)} team budget.`],
  ["Score from real matches", "Goals, assists and clean sheets earn team points every gameweek."],
  ["Win bets, buy better players", "Coins you win betting pay for the stars your rivals can’t afford."],
];

function Intro() {
  return (
    <ol className="space-y-4">
      {STEPS.map(([title, text], i) => (
        <li key={title} className="flex gap-3.5">
          <span className="tabular grid h-7 w-7 shrink-0 place-items-center rounded-full border border-hairline-strong text-caption font-semibold">{i + 1}</span>
          <span>
            <span className="block text-body font-semibold">{title}</span>
            <span className="block text-caption text-text-secondary">{text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** For visitors: what team mode is, with an example eleven. */
function Preview({ children }: { children: React.ReactNode }) {
  const [sample, setSample] = useState<Awaited<ReturnType<typeof sampleSquad>> | null>(null);
  useEffect(() => {
    sampleSquad().then(setSample).catch(() => {});
  }, []);
  return (
    <div className="pt-5">
      <h2 className="text-heading font-semibold">Build your own team</h2>
      <div className="mt-5">
        <Intro />
      </div>
      <div className="mt-6">{children}</div>
      {sample && (
        <div className="animate-rise mt-8">
          <p className="mb-3 text-caption text-text-secondary">An example team for {coins(START_BUDGET)}</p>
          <Pitch lineup={sample.lineup} cards={sample.cards} />
        </div>
      )}
    </div>
  );
}

function Start({ teamName, onDone }: { teamName: string; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function start(ready: number | null) {
    setBusy(true);
    setError(null);
    try {
      const r = await startSquad(ready);
      if (r.ok) await onDone();
      else setError(r.error);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pt-5">
      <h2 className="text-heading font-semibold">{teamName} needs players</h2>
      <div className="mt-5">
        <Intro />
      </div>
      {error && <p className="mt-5 text-caption text-loss" role="alert">{error}</p>}
      <div className="mt-7">
        <ReadyMade take={start} />
      </div>
      <button type="button" disabled={busy} onClick={() => void start(null)} className="pressable mt-2 h-12 w-full rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60">
        Pick all players myself
      </button>
      <p className="mt-3 text-center text-micro text-text-tertiary">The budget only buys footballers. Releasing one later returns 50 to 70% of the price.</p>
    </div>
  );
}
