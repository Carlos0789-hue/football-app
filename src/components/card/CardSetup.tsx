"use client";

import { useState, type FormEvent } from "react";
import { createCard } from "@/app/actions/card";
import { PrimaryButton } from "@/components/AuthForm";
import { checkDetails } from "@/lib/card/details";
import { JERSEYS } from "@/lib/card/shop";
import { startStats, STYLES, type StyleId } from "@/lib/card/stats";
import { DetailFields, toDetails, type DetailInput } from "./DetailFields";
import { Jersey } from "./Jersey";
import { PlayerCard } from "./PlayerCard";

/** First-time setup: starting style, shirt name, number and team name. */
export function CardSetup({ onDone }: { onDone: () => Promise<void> }) {
  const [style, setStyle] = useState<StyleId>("winger");
  const [jersey, setJersey] = useState(JERSEYS[0].id);
  const [input, setInput] = useState<DetailInput>({ shirtName: "", shirtNumber: "10", teamName: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const details = toDetails(input);
    const checked = checkDetails(details);
    if (!checked.ok) return setError(checked.error);
    setError(null);
    setBusy(true);
    try {
      const r = await createCard(style, details, jersey);
      if (r.ok) await onDone();
      else setError(r.error);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="animate-rise pt-4" noValidate>
      <div className="mx-auto w-[210px]">
        <PlayerCard
          face={{ rank: 0, number: 54, shirtName: input.shirtName.trim() || "Your name", shirtNumber: Number(input.shirtNumber) || 10, jersey, logo: "futero", stats: startStats(style) }}
        />
      </div>
      <fieldset className="mt-4">
        <legend className="text-title font-semibold">Choose your starting style</legend>
        <div className="mt-1 divide-y divide-hairline">
          {STYLES.map((s) => (
            <label key={s.id} className="flex min-h-15 cursor-pointer items-center gap-3.5 py-2.5">
              <input type="radio" name="style" checked={style === s.id} onChange={() => setStyle(s.id)} className="h-5 w-5 shrink-0 accent-[var(--text)]" />
              <span className="flex-1">
                <span className="block font-semibold">{s.name}</span>
                <span className="block text-caption text-text-secondary">{s.boost}</span>
              </span>
              <span className="tabular text-caption font-semibold">+12 each</span>
            </label>
          ))}
        </div>
        <p className="mt-1 text-caption text-text-secondary">You can&apos;t change your style later. Everything else you can.</p>
      </fieldset>
      <fieldset className="mt-6">
        <legend className="text-title font-semibold">Choose your jersey</legend>
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {JERSEYS.map((j) => (
            <label key={j.id} className={`cursor-pointer rounded-[var(--radius-sm)] p-1 has-focus-visible:outline-2 ${jersey === j.id ? "bg-surface-raised ring-2 ring-text ring-inset" : "bg-surface"}`}>
              <input type="radio" name="jersey" checked={jersey === j.id} onChange={() => setJersey(j.id)} className="sr-only" />
              <span className="sr-only">{j.name}</span>
              <Jersey id={j.id} small />
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 space-y-4">
        <DetailFields
          value={input}
          onChange={(v) => {
            setInput(v);
            setError(null);
          }}
        />
        {error && <p className="text-caption text-loss" role="alert">{error}</p>}
        <PrimaryButton busy={busy}>Create my card</PrimaryButton>
      </div>
    </form>
  );
}
