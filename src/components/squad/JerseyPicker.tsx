"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadJerseys, wearItem } from "@/app/actions/card";
import { LockedJersey } from "@/components/card/LockedJersey";
import { jerseyOf, lockText, type Offer } from "@/lib/card/shop";
import { GemPrice } from "@/components/gems/GemMark";
import { EARLY_JERSEY } from "@/lib/gems/catalog";
import { Sheet } from "./Sheet";

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

/** Changes the jersey of the whole team. A locked one leads to the gem shop; nothing is bought here. */
export function JerseyPicker({ current, onClose, onDone }: { current: string; onClose: () => void; onDone: () => Promise<void> }) {
  const [jerseys, setJerseys] = useState<{ id: string; offer: Offer }[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wearing = busy ?? jerseyOf(current).id;

  useEffect(() => {
    let gone = false;
    loadJerseys()
      .then((list) => {
        if (!gone) setJerseys(list);
      })
      .catch(() => {
        if (!gone) setError(UNREACHABLE);
      });
    return () => {
      gone = true;
    };
  }, []);

  async function wear(id: string) {
    if (id === wearing) return onClose();
    setBusy(id);
    setError(null);
    try {
      const r = await wearItem("jersey", id);
      if (r.ok) {
        await onDone();
        return onClose();
      }
      setError(r.error);
    } catch {
      setError(UNREACHABLE);
    }
    setBusy(null);
  }

  return (
    <Sheet label="Team jersey" onClose={onClose}>
      <h2 className="text-title font-semibold">Team jersey</h2>
      <p className="mt-0.5 text-caption text-text-secondary">Your whole team wears it, and so does your own card.</p>
      <ul className="mt-4 grid min-h-[17rem] grid-cols-3 content-start gap-2" aria-busy={jerseys === null && !error}>
        {jerseys?.map(({ id, offer }) => {
          const mine = offer.kind === "wear" || id === wearing;
          if ((offer.kind === "gems" || offer.kind === "cup") && !mine) return null;
          return (
            <li key={id}>
              {mine ? (
                <button type="button" disabled={busy !== null} aria-pressed={wearing === id} onClick={() => void wear(id)} className={`pressable w-full rounded-[var(--radius-sm)] p-2 ${wearing === id ? "bg-surface-raised ring-2 ring-text ring-inset" : ""}`}>
                  <LockedJersey id={id} locked={false} />
                  <span className="mt-1 block text-caption font-semibold">{jerseyOf(id).name}</span>
                </button>
              ) : (
                <Link href={`/shop?tab=kit&item=jersey:${id}`} className="pressable block w-full rounded-[var(--radius-sm)] p-2 text-center">
                  <LockedJersey id={id} locked />
                  <span className="mt-1 block text-caption font-semibold">{jerseyOf(id).name}</span>
                  {offer.kind === "locked" && <span className="tabular block text-micro text-text-secondary">{lockText(offer)}</span>}
                  <span className="tabular mt-0.5 block text-micro font-semibold">or <GemPrice value={EARLY_JERSEY} size={10} /></span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
      <Link href="/card" className="mt-3 grid h-11 place-items-center text-body font-semibold text-text-secondary">
        More in the shop
      </Link>
    </Sheet>
  );
}
