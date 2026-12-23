"use client";

import { useState, type FormEvent } from "react";
import { editCard, type MyCard } from "@/app/actions/card";
import { PrimaryButton } from "@/components/AuthForm";
import { DetailFields, toDetails, type DetailInput } from "./DetailFields";

export function EditDetails({ card, reload }: { card: MyCard; reload: () => Promise<void> }) {
  const [input, setInput] = useState<DetailInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!input)
    return (
      <button
        type="button"
        onClick={() => setInput({ shirtName: card.shirtName, shirtNumber: String(card.shirtNumber), teamName: card.teamName })}
        className="pressable mt-6 h-12 w-full rounded-full border border-hairline-strong font-semibold"
      >
        Change name or number
      </button>
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!input) return;
    setError(null);
    setBusy(true);
    try {
      const r = await editCard(toDetails(input));
      if (!r.ok) return setError(r.error);
      await reload();
      setInput(null);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
      <DetailFields value={input} onChange={setInput} />
      {error && <p className="text-caption text-loss" role="alert">{error}</p>}
      <PrimaryButton busy={busy}>Save</PrimaryButton>
      <button type="button" onClick={() => setInput(null)} className="h-11 w-full font-semibold text-text-secondary">
        Cancel
      </button>
    </form>
  );
}
