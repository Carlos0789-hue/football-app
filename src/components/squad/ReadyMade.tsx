"use client";

import { useState } from "react";
import { previewTeam, type TeamPreview } from "@/app/actions/squad";
import { Price } from "./Footballer";
import { Pitch } from "./Pitch";

/** Shows ready-made teams one at a time, so nobody buys fifteen players unseen. */
export function ReadyMade({ take }: { take: (n: number) => Promise<unknown> }) {
  const [n, setN] = useState(0);
  const [team, setTeam] = useState<TeamPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function show(next: number) {
    setBusy(true);
    try {
      const t = await previewTeam(next);
      setTeam(t);
      setN(next);
      setFailed(!t);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function use() {
    setBusy(true);
    try {
      await take(n);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {team && (
        <div key={n} className="animate-rise mb-4">
          <Pitch lineup={team.lineup} cards={team.cards} chemistry={team.chemistry.byCard} />
          <p className="tabular mt-4 flex items-center justify-between text-caption text-text-secondary">
            <span>Chemistry {team.chemistry.total}/33</span>
            <span className="inline-flex gap-1.5">
              Costs <Price value={team.cost} className="text-text" />
            </span>
          </p>
        </div>
      )}
      {failed && <p className="mb-3 text-caption text-loss" role="alert">We couldn&apos;t load a team. Try again.</p>}
      <button type="button" disabled={busy} onClick={() => void (team ? use() : show(0))} className="pressable h-12 w-full rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60">
        {busy ? "One moment…" : team ? "Use this team" : "Show me a ready-made team"}
      </button>
      {team && (
        <button type="button" disabled={busy} onClick={() => void show(n + 1)} className="pressable mt-2 h-12 w-full rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60">
          Show another
        </button>
      )}
    </>
  );
}
