"use client";

import { useState } from "react";
import { claimPromoCard, type CardView, type MySquad } from "@/app/actions/squad";
import { LocalTime } from "@/components/LocalTime";
import { Price, Row } from "./Footballer";

/** The current promo: six named special cards, each with one clear way to get it. */
export function PromoView({ promo, open, done }: { promo: MySquad["promo"]; open: (card: CardView, price?: number) => void; done: (name: string) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!promo) return <p className="py-14 text-center text-caption text-text-secondary">No promo right now. The next one comes with the new season.</p>;

  async function claim(card: CardView) {
    setBusy(card.cardId);
    setError(null);
    try {
      const r = await claimPromoCard(card.cardId);
      if (r.ok) await done(card.shortName);
      else setError(r.error);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <h3 className="font-display text-display font-extrabold text-gold">{promo.name}</h3>
      <p className="mt-1 text-caption text-text-secondary">
        Six special cards until <LocalTime ms={promo.until} format="dayTime" />. They earn double coins and stay yours.
      </p>
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
      <ul className="mt-3 divide-y divide-hairline">
        {promo.cards.map(({ card, way, progress, owned }) => {
          const ready = way.kind === "challenge" && !owned && progress >= way.challenge.target;
          return (
            <li key={card.cardId} className="flex items-center gap-3">
              <button type="button" className="min-w-0 flex-1" onClick={() => open(card, way.kind === "coins" && !owned ? way.price : undefined)}>
                <Row card={card} detail={way.kind === "challenge" && !owned ? way.challenge.title : undefined} />
              </button>
              <span className="shrink-0 text-right">
                {owned ? (
                  <span className="text-caption font-semibold text-gold">Yours</span>
                ) : way.kind === "coins" ? (
                  <Price value={way.price} className="text-body" />
                ) : way.kind === "gems" ? (
                  <span className="text-caption text-text-tertiary">Coming later</span>
                ) : ready ? (
                  <button type="button" disabled={busy === card.cardId} onClick={() => void claim(card)} className="pressable h-9 rounded-full bg-text px-4 text-caption font-semibold text-bg disabled:opacity-60">
                    Collect
                  </button>
                ) : (
                  <span className="tabular text-caption font-semibold text-text-secondary">
                    {progress}/{way.challenge.target}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
