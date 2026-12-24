"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { wearItem } from "@/app/actions/card";
import { myJerseys } from "@/app/actions/gems";
import { Jersey } from "@/components/card/Jersey";
import { JERSEYS, jerseyOf } from "@/lib/card/shop";
import { Sheet } from "./Sheet";

/** Jerseys everyone can wear. Bought ones join them, so a tap here never costs anything. */
const FREE = JERSEYS.filter((j) => j.price === 0 && !j.gems && j.rank === undefined);

/** Changes the jersey of the whole team. */
export function JerseyPicker({ current, onClose, onDone }: { current: string; onClose: () => void; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bought, setBought] = useState<string[]>([]);
  useEffect(() => {
    myJerseys().then(setBought).catch(() => {});
  }, []);
  const wearing = busy ?? jerseyOf(current).id;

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
      setError("We couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  return (
    <Sheet label="Team jersey" onClose={onClose}>
      <h2 className="text-title font-semibold">Team jersey</h2>
      <p className="mt-0.5 text-caption text-text-secondary">Your whole team wears it, and so does your own card.</p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {[...FREE, ...JERSEYS.filter((j) => bought.includes(j.id))].map((j) => (
          <li key={j.id}>
            <button type="button" disabled={busy !== null} aria-pressed={wearing === j.id} onClick={() => void wear(j.id)} className={`pressable w-full rounded-[var(--radius-sm)] p-2 ${wearing === j.id ? "bg-surface-raised ring-2 ring-text ring-inset" : ""}`}>
              <Jersey id={j.id} />
              <span className="mt-1 block text-caption font-semibold">{j.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
      <Link href="/card" className="mt-3 grid h-11 place-items-center text-body font-semibold text-text-secondary">
        More in the shop
      </Link>
    </Sheet>
  );
}
