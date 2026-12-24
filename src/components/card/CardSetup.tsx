"use client";

import { useState, type FormEvent } from "react";
import { createCard } from "@/app/actions/card";
import { PrimaryButton } from "@/components/AuthForm";
import { checkDetails } from "@/lib/card/details";
import { JERSEYS, lockText, offerFor } from "@/lib/card/shop";
import { startStats, STYLES, type StyleId } from "@/lib/card/stats";
import { DetailFields, toDetails, type DetailInput } from "./DetailFields";
import { LockedJersey } from "./LockedJersey";
import { PlayerCard } from "./PlayerCard";

/** First-time setup: starting style, shirt name, number and team name. */
export function CardSetup({ onDone }: { onDone: () => Promise<void> }) {
  const [style, setStyle] = useState<StyleId>("winger");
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
      const r = await createCard(style, details);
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
          face={{ rank: 0, number: 54, shirtName: input.shirtName.trim() || "Your name", shirtNumber: Number(input.shirtNumber) || 10, jersey: "black", logo: "futero", stats: startStats(style) }}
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
      <section className="mt-6">
        <h2 className="text-title font-semibold">You start in black</h2>
        <p className="mt-0.5 text-caption text-text-secondary">Earn the other jerseys by playing.</p>
        <ul className="mt-3 grid grid-cols-5 gap-2">
          {JERSEYS.map((j) => {
            const offer = offerFor("jersey", j, [], { rank: 0, level: 1, tasks: 0 });
            if (offer.kind !== "locked") return null;
            return (
              <li key={j.id} className="text-center">
                <LockedJersey id={j.id} small locked />
                <span className="sr-only">{j.name}: </span>
                <span className="mt-1 block text-micro text-text-secondary">{offer.by === "tasks" ? `${offer.need} tasks` : lockText(offer)}</span>
              </li>
            );
          })}
        </ul>
      </section>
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
