"use client";

import { useState } from "react";
import type { MyCard } from "@/app/actions/card";
import { lastPlace, RANKS } from "@/lib/card/ranks";
import { COUNTED_PER_DAY, STAT_HOW, STAT_NAMES } from "@/lib/card/stats";
import { MyCardEffect } from "@/components/gems/Player";
import { CardShop } from "./CardShop";
import { EditDetails } from "./EditDetails";
import { PlayerCard, type CardFace } from "./PlayerCard";
import { Teams } from "./Teams";

const TABS = ["Card", "Performance", "Shop"] as const;
const number = (n: number) => n.toLocaleString("en-GB");

export function faceOf(card: Omit<CardFace, "rank" | "number" | "stats"> & { standing: MyCard["standing"]; stats?: number[] }): CardFace {
  return {
    rank: card.standing.rank,
    number: card.standing.number,
    shirtName: card.shirtName,
    shirtNumber: card.shirtNumber,
    jersey: card.jersey,
    logo: card.logo,
    colour: card.colour,
    stats: card.stats,
  };
}

export function CardView({ card, reload }: { card: MyCard; reload: () => Promise<void> }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Card");
  return (
    <>
      <div role="tablist" aria-label="Your card" className="grid grid-cols-3 border-b border-hairline">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-12 border-b-2 text-caption font-semibold transition-colors ${tab === t ? "border-text text-text" : "border-transparent text-text-secondary"}`}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Card" && <Overview card={card} reload={reload} />}
      {tab === "Performance" && <Performance card={card} />}
      {tab === "Shop" && <CardShop card={card} reload={reload} />}
    </>
  );
}

function Overview({ card, reload }: { card: MyCard; reload: () => Promise<void> }) {
  const [back, setBack] = useState(false);
  const { standing } = card;
  const next = RANKS[standing.rank + 1];
  return (
    <div className="animate-rise pt-5">
      <button type="button" onClick={() => setBack((b) => !b)} className="pressable mx-auto block w-[270px] text-left">
        <MyCardEffect>
          <PlayerCard face={faceOf(card)} back={back} />
        </MyCardEffect>
        <span className="sr-only">Turn the card over</span>
      </button>
      <p className="mt-1 text-center text-caption text-text-secondary">Tap the card to turn it over</p>
      <section aria-label="World ranking" className="mt-6">
        <div className="flex items-baseline justify-between">
          <p className="text-title font-semibold">{RANKS[standing.rank].name}</p>
          <p className="tabular text-caption text-text-secondary">
            #{number(standing.place)} of {number(standing.total)}
          </p>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
          <div className="h-full rounded-full bg-text" style={{ width: `${Math.max(3, Math.round(standing.progress * 100))}%` }} />
        </div>
        <p className="mt-2 text-caption text-text-secondary">
          {next ? `Reach #${number(lastPlace(standing.rank + 1, standing.total))} in the world to become ${next.name}.` : "You're at the very top. Hold your place."}
        </p>
      </section>
      <Teams card={card} reload={reload} />
      <EditDetails card={card} reload={reload} />
    </div>
  );
}

function Performance({ card }: { card: MyCard }) {
  return (
    <div className="animate-rise pt-2">
      <ul className="divide-y divide-hairline">
        {STAT_NAMES.map((name, i) => (
          <li key={name} className="py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <p>
                <span className="font-semibold">{name}</span> <span className="ml-1.5 text-caption text-text-secondary">{STAT_HOW[i]}</span>
              </p>
              <p className="tabular text-title font-bold">{card.stats[i]}</p>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-label={`Progress to the next point of ${name}`} aria-valuenow={card.bars[i]} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-text" style={{ width: `${card.bars[i]}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-caption text-text-secondary">
        Fill a bar to raise that stat by 1. A lost bet empties part of the bar but never lowers the stat. Your world rank can still move when others pass you. Stake size makes no difference, and only your first {COUNTED_PER_DAY} bets and first {COUNTED_PER_DAY} friend bets a day count.
      </p>
    </div>
  );
}
