"use client";

import Link from "next/link";
import { useState } from "react";
import { claimPromoCard, type CardView, type MySquad } from "@/app/actions/squad";
import { LocalTime } from "@/components/LocalTime";
import { Icon } from "@/components/icons";
import { DAILY_BETS_FREE } from "@/lib/limits";
import { Row } from "./Footballer";

/** The current promo: special cards to earn, then the gem editions, which only change a look. */
export function PromoView({ promo, level, open, done }: { promo: MySquad["promo"]; level: number; open: (card: CardView) => void; done: (name: string) => Promise<void> }) {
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
        Three special cards until <LocalTime ms={promo.until} format="dayTime" />. You can only earn them, and they stay yours. In your team, they multiply the coins from their points.
      </p>
      <p className="mt-2 text-caption text-text-secondary">Place and win your bets during the promo, at the odds shown or higher. Only your first {DAILY_BETS_FREE} bets a day count, and friend bets don&apos;t. Team points add up over the promo&apos;s finished gameweeks.</p>
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
      <ul className="mt-3 divide-y divide-hairline">
        {promo.cards.map(({ card, challenge, progress, owned }) => {
          const locked = level < challenge.level;
          const ready = !owned && !locked && progress >= challenge.target;
          return (
            <li key={card.cardId} className="flex items-center gap-3">
              <button type="button" className="min-w-0 flex-1" onClick={() => open(card)}>
                <Row card={card} detail={owned ? undefined : challenge.title} />
              </button>
              <span className="shrink-0 text-right">
                {owned ? (
                  <span className="text-caption font-semibold text-gold">Yours</span>
                ) : ready ? (
                  <button type="button" disabled={busy === card.cardId} onClick={() => void claim(card)} className="pressable h-9 rounded-full bg-accent px-4 text-caption font-semibold text-on-accent disabled:opacity-60">
                    Collect
                  </button>
                ) : (
                  <span className="tabular text-caption font-semibold text-text-secondary">
                    {progress}/{challenge.target}
                    {locked && (
                      <span className="mt-0.5 flex items-center justify-end gap-1 text-micro text-text-tertiary">
                        <Icon name="lock" size={11} /> Level {challenge.level}
                      </span>
                    )}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      <h4 className="mt-8 text-body font-semibold">Gem editions</h4>
      <p className="mt-1 text-caption text-text-secondary">A new look for a footballer you own. Rating, points and coins stay the same.</p>
      <ul className="mt-3 divide-y divide-hairline">
        {promo.editions.map(({ id, card, owned, bought }) => (
          <li key={id} className="flex items-center gap-3">
            <button type="button" className="min-w-0 flex-1" onClick={() => open(card)}>
              <Row card={card} detail={owned ? "In your squad" : undefined} />
            </button>
            {bought ? (
              <span className="shrink-0 text-caption font-semibold">Yours</span>
            ) : (
              <Link href="/shop?tab=edition" className="pressable grid h-9 shrink-0 place-items-center rounded-full border border-hairline-strong px-4 text-caption font-semibold">
                Gem shop
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
