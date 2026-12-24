"use client";

import { useEffect, useState } from "react";
import { loadClub, setBetaClub, type ClubState } from "@/app/actions/clans";
import { smallLine, smallSolid } from "./ui";

/** Futero Club on the profile. In the beta it is free and can be switched on and off, so testers see both sides. */
export function ClubCard({ onChange }: { onChange?: () => void }) {
  const [state, setState] = useState<ClubState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadClub().then(setState).catch(() => {});
  }, []);
  if (!state || (!state.club && !state.free)) return null;

  const toggle = async () => {
    setBusy(true);
    const r = await setBetaClub(!state.club);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setState({ ...state, club: r.value });
    onChange?.();
  };
  return (
    <section className="mt-8">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-title font-semibold">Futero Club</h2>
          <p className="mt-1 text-caption text-text-secondary">
            Start your own clan, play clan pots and join as many clans as you like.
            {state.free && !state.paid && " Free while the beta runs."}
          </p>
        </div>
        {!state.paid && (
          <button type="button" disabled={busy} onClick={toggle} className={state.club ? smallLine : smallSolid}>
            {state.club ? "Turn off" : "Turn on"}
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-caption text-loss" role="alert">{error}</p>}
    </section>
  );
}
