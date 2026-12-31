"use client";

import Link from "next/link";
import { useState } from "react";
import { wearItem, type MyCard } from "@/app/actions/card";
import { lockHint, lockText, offerFor, SHOP, type ShopItem, type Slot } from "@/lib/card/shop";
import { coins } from "@/lib/format";
import { GemMark, GemPrice } from "@/components/gems/GemMark";
import { EARLY_JERSEY, euros } from "@/lib/gems/catalog";
import { Icon } from "@/components/icons";
import { useStore } from "@/state/store";
import { faceOf } from "./CardView";
import { LockedJersey } from "./LockedJersey";
import { LOGO_PATHS } from "./logos";
import { PlayerCard } from "./PlayerCard";

const AISLES: { slot: Slot; label: string }[] = [
  { slot: "jersey", label: "Jerseys" },
  { slot: "logo", label: "Logos" },
];

export function CardShop({ card, reload }: { card: MyCard; reload: () => Promise<void> }) {
  const { refresh } = useStore();
  const [slot, setSlot] = useState<Slot>("jersey");
  const [trying, setTrying] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const worn = card[slot];
  // A cup's jersey only shows once the player has it; the cup itself offers it.
  const items = SHOP[slot].filter((i) => !i.cup || card.owned.includes(`${slot}:${i.id}`));
  const chosen = items.find((i) => i.id === (trying ?? worn)) ?? items[0];
  const offer = offerFor(slot, chosen, card.owned, card.reached);
  const wearing = chosen.id === worn;
  const short = offer.kind === "buy" ? offer.price - card.balance : 0;

  const status = (item: ShopItem) => {
    if (item.id === worn) return "Wearing";
    const o = offerFor(slot, item, card.owned, card.reached);
    if (o.kind === "buy") return `${coins(o.price)} coins`;
    if (o.kind === "locked") return lockText(o);
    if (o.kind === "gems") return "Gem shop";
    return item.price > 0 || item.rank !== undefined || item.level !== undefined || item.tasks !== undefined || item.gems || item.cup ? "Yours" : "Free";
  };
  const action = wearing
    ? `You're wearing ${chosen.name}`
    : offer.kind === "gems"
      ? "See it in the gem shop"
      : offer.kind === "locked"
        ? lockHint(offer)
        : short > 0
          ? `You need ${coins(short)} more coins`
          : offer.kind === "buy"
            ? `Buy ${chosen.name} for ${coins(offer.price)} coins`
            : `Wear ${chosen.name}`;
  const off = wearing || offer.kind === "locked" || short > 0;

  async function wear() {
    setError(null);
    setBusy(true);
    try {
      const r = await wearItem(slot, chosen.id);
      if (!r.ok) return setError(r.error);
      await Promise.all([reload(), refresh()]);
      setTrying(null);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-rise pt-4">
      <div className="mx-auto w-[190px]">
        <PlayerCard face={{ ...faceOf(card), [slot]: chosen.id }} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {AISLES.map((a) => (
          <button
            key={a.slot}
            type="button"
            aria-pressed={slot === a.slot}
            onClick={() => {
              setSlot(a.slot);
              setTrying(null);
              setError(null);
            }}
            className={`h-11 rounded-full text-caption font-semibold ${slot === a.slot ? "bg-accent text-on-accent" : "bg-surface-raised"}`}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={chosen.id === item.id}
              onClick={() => {
                setTrying(item.id);
                setError(null);
              }}
              className={`pressable flex flex-col items-center gap-0.5 rounded-[var(--radius-md)] bg-surface px-1.5 py-3 ${chosen.id === item.id ? "ring-2 ring-text ring-inset" : ""}`}
            >
              <span className="grid h-[72px] w-[72px] place-items-center">
                {slot === "logo" ? (
                  <svg viewBox="0 0 24 24" className="w-12" aria-hidden>
                    <path d={LOGO_PATHS[item.id]} fill="currentColor" fillRule="evenodd" />
                  </svg>
                ) : (
                  <LockedJersey id={item.id} number={card.shirtNumber} locked={offerFor(slot, item, card.owned, card.reached).kind === "locked"} />
                )}
              </span>
              <span className="text-caption font-semibold">{item.name}</span>
              <span className="tabular text-micro text-text-secondary">{status(item)}</span>
            </button>
        ))}
      </div>
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
      {offer.kind === "gems" ? (
        <Link href={`/shop?tab=kit&item=${slot}:${chosen.id}`} className="pressable mt-4 grid h-12 w-full place-items-center rounded-full bg-accent font-semibold text-on-accent">
          {action}
        </Link>
      ) : (
        <button type="button" disabled={off || busy} onClick={() => void wear()} className={`pressable mt-4 h-12 w-full rounded-full font-semibold ${off ? "bg-surface-raised text-text-secondary" : "bg-accent text-on-accent"}`}>
          {busy ? "One moment…" : action}
        </button>
      )}
      {slot === "jersey" && offer.kind === "locked" && (
        <Link href={`/shop?tab=kit&item=jersey:${chosen.id}`} className="pressable mt-2 flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-accent font-semibold text-on-accent">
          Get it now for <GemPrice value={EARLY_JERSEY} size={15} /> <span className="font-medium opacity-65">({euros(EARLY_JERSEY)})</span>
        </Link>
      )}
      <p className="mt-3 text-center text-caption text-text-secondary">The shop only changes your look, never your stats.</p>
      <Link href="/shop" className="pressable mt-5 flex items-center gap-3 border-t border-hairline py-4">
        <GemMark size={22} />
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">Gem shop</span>
          <span className="block text-caption text-text-secondary">Card designs, jerseys, frames, win celebrations and more</span>
        </span>
        <Icon name="chevronRight" size={18} className="text-text-tertiary" />
      </Link>
    </div>
  );
}
