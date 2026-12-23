"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadCardSummary, type CardSummary } from "@/app/actions/card";
import { MyCardEffect } from "@/components/gems/Player";
import { Icon } from "@/components/icons";
import { RANKS } from "@/lib/card/ranks";
import { useStore } from "@/state/store";
import { PlayerCard } from "./PlayerCard";

/** The player's card at the top of the home screen, or the way to create it. */
export function CardStrip() {
  const { mode } = useStore();
  const [card, setCard] = useState<CardSummary | null | undefined>(undefined);

  useEffect(() => {
    if (mode !== "account") return;
    let gone = false;
    loadCardSummary()
      .then((r) => {
        if (!gone && r.signedIn) setCard(r.card);
      })
      .catch(() => {
        // The home screen works without the card.
      });
    return () => {
      gone = true;
    };
  }, [mode]);

  if (mode !== "account" || card === undefined) return null;
  return (
    <Link href="/card" className="pressable animate-rise flex items-center gap-4 border-b border-hairline pb-5">
      <span className="w-[84px] shrink-0">
        <MyCardEffect still>
          <PlayerCard
            face={
              card
                ? { rank: card.standing.rank, number: card.standing.number, shirtName: card.shirtName, shirtNumber: card.shirtNumber, jersey: card.jersey, logo: card.logo, colour: card.colour }
                : { rank: 0, number: 54, shirtName: "You", shirtNumber: 10, jersey: "plain", logo: "futero", colour: "black" }
            }
          />
        </MyCardEffect>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-title font-semibold">{card ? card.teamName : "Create your card"}</span>
        <span className="tabular block text-caption text-text-secondary">
          {card ? `${RANKS[card.standing.rank].name}, #${card.standing.place.toLocaleString("en-GB")} in the world` : "Choose your style, your shirt number and your team name."}
        </span>
      </span>
      <Icon name="chevronRight" size={18} className="text-text-tertiary" />
    </Link>
  );
}
