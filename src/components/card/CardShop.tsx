"use client";

import Link from "next/link";
import { useState } from "react";
import { wearItem, type MyCard } from "@/app/actions/card";
import { RANKS } from "@/lib/card/ranks";
import { COLOURS, offerFor, SHOP, type ShopItem, type Slot } from "@/lib/card/shop";
import { coins } from "@/lib/format";
import { GemMark } from "@/components/gems/GemMark";
import { Icon } from "@/components/icons";
import { useStore } from "@/state/store";
import { faceOf } from "./CardView";
import { Jersey } from "./Jersey";
import { LOGO_PATHS } from "./logos";
import { PlayerCard } from "./PlayerCard";

const AISLES: { slot: Slot; label: string }[] = [
  { slot: "jersey", label: "Jerseys" },
  { slot: "logo", label: "Logos" },
  { slot: "colour", label: "Colours" },
];

export function CardShop({ card, reload }: { card: MyCard; reload: () => Promise<void> }) {
  const { refresh } = useStore();
  const [slot, setSlot] = useState<Slot>("jersey");
  const [trying, setTrying] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const worn = card[slot];
  const items = SHOP[slot];
  const chosen = items.find((i) => i.id === (trying ?? worn)) ?? items[0];
  const offer = offerFor(slot, chosen, card.owned, card.standing.rank);
  const wearing = chosen.id === worn;
  const short = offer.kind === "buy" ? offer.price - card.balance : 0;

  const status = (item: ShopItem) => {
    if (item.id === worn) return "Wearing";
    const o = offerFor(slot, item, card.owned, card.standing.rank);
    if (o.kind === "buy") return `${coins(o.price)} coins`;
    if (o.kind === "locked") return `${RANKS[o.rank].name} rank`;
    if (o.kind === "gems") return "Gem shop";
    return item.price > 0 || item.rank !== undefined || item.gems ? "Yours" : "Free";
  };
  const action = wearing
    ? `You're wearing ${chosen.name}`
    : offer.kind === "gems"
      ? "See it in the gem shop"
      : offer.kind === "locked"
        ? `Earned at ${RANKS[offer.rank].name} rank`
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

  const colour = COLOURS.find((c) => c.id === card.colour) ?? COLOURS[0];
  const light = RANKS[card.standing.rank].light;
  return (
    <div className="animate-rise pt-4">
      <div className="mx-auto w-[190px]">
        <PlayerCard face={{ ...faceOf(card), [slot]: chosen.id }} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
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
            className={`h-11 rounded-full text-caption font-semibold ${slot === a.slot ? "bg-text text-bg" : "bg-surface-raised"}`}
          >
            {a.label}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {items.map((item) => {
          const c = slot === "colour" ? (COLOURS.find((x) => x.id === item.id) ?? COLOURS[0]) : colour;
          return (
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
                  <Jersey main={c.main} trim={c.trim ?? light} ink={c.ink} pattern={slot === "jersey" ? item.id : card.jersey} number={card.shirtNumber} />
                )}
              </span>
              <span className="text-caption font-semibold">{item.name}</span>
              <span className="tabular text-micro text-text-secondary">{status(item)}</span>
            </button>
          );
        })}
      </div>
      {error && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}
      {offer.kind === "gems" ? (
        <Link href="/shop?tab=kit" className="pressable mt-4 grid h-12 w-full place-items-center rounded-full bg-text font-semibold text-bg">
          {action}
        </Link>
      ) : (
        <button type="button" disabled={off || busy} onClick={() => void wear()} className={`pressable mt-4 h-12 w-full rounded-full font-semibold ${off ? "bg-surface-raised text-text-secondary" : "bg-text text-bg"}`}>
          {busy ? "One moment…" : action}
        </button>
      )}
      <p className="mt-3 text-center text-caption text-text-secondary">The shop only changes your look, never your stats.</p>
      <Link href="/shop" className="pressable mt-5 flex items-center gap-3 border-t border-hairline py-4">
        <GemMark size={22} />
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">Gem shop</span>
          <span className="block text-caption text-text-secondary">Card effects, frames, win celebrations and more</span>
        </span>
        <Icon name="chevronRight" size={18} className="text-text-tertiary" />
      </Link>
    </div>
  );
}
