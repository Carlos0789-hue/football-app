"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cardForm, type CardForm, type CardView } from "@/app/actions/squad";
import { EditionArt } from "@/components/gems/EditionArt";
import { LocalTime } from "@/components/LocalTime";
import { CLUBS } from "@/lib/data/clubs";
import { competitionById } from "@/lib/data/fixtures";
import { Change, flag, Price, Rating } from "./Footballer";
import { Kit } from "@/components/Kit";
import { Sheet } from "./Sheet";

/** Everything about one footballer, with the actions that make sense on that screen. */
export function CardSheet({ card, price, onClose, children }: { card: CardView; price?: number; onClose: () => void; children?: ReactNode }) {
  const [form, setForm] = useState<CardForm | null>(null);
  useEffect(() => {
    let gone = false;
    cardForm(card.cardId)
      .then((f) => !gone && setForm(f))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [card.cardId]);

  return (
    <Sheet label={card.name} onClose={onClose}>
      <div className="flex items-center gap-4">
        <span className={`relative grid h-20 w-[72px] shrink-0 place-items-center rounded-[var(--radius-md)] ${card.special ? "bg-gold-soft ring-1 ring-gold" : "bg-surface-raised"}`}>
          {card.edition && <EditionArt look={card.edition} />}
          <span className="relative">
            <Kit club={CLUBS[card.clubId]} size={50} />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          {card.special && <p className="text-caption font-semibold text-gold">{card.special}</p>}
          <h2 className="text-heading font-semibold">{card.name}</h2>
          <p className="truncate text-caption text-text-secondary">
            {card.position} · {CLUBS[card.clubId].name} · {competitionById(card.leagueId).name}
          </p>
          <p className="text-caption text-text-secondary">
            Age {card.age} <span aria-hidden>{flag(card.nation)}</span>
          </p>
        </div>
        <Rating card={card} className="text-hero" />
      </div>

      {card.special && <p className="mt-4 text-caption text-text-secondary">Special card: earns double coins in your team. Team points stay the same, so the leaderboard is fair.</p>}

      <div className="mt-5 min-h-[104px] text-caption">
        {form && form.recent.length > 0 && (
          <>
            <h3 className="font-medium text-text-secondary">Last matches</h3>
            <ul className="mt-1 mb-4 divide-y divide-hairline">
              {form.recent.map((m, i) => (
                <li key={i} className="flex justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate">{m.opponent}</span>
                  <span className="tabular shrink-0 text-text-secondary">
                    {m.minutes ? [`${m.minutes} min`, m.goals && `${m.goals} ${m.goals === 1 ? "goal" : "goals"}`, m.assists && `${m.assists} ${m.assists === 1 ? "assist" : "assists"}`].filter(Boolean).join(" · ") : "Didn’t play"}
                    <span className="ml-3 inline-block w-12 text-right whitespace-nowrap font-semibold text-text">{m.points} pts</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {form && form.next.length > 0 && (
          <>
            <h3 className="font-medium text-text-secondary">Next matches</h3>
            <ul className="mt-1 divide-y divide-hairline">
              {form.next.map((m) => (
                <li key={m.kickoff} className="flex justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate">
                    {m.opponent} <span className="text-text-tertiary">{m.home ? "home" : "away"}</span>
                  </span>
                  <span className="tabular shrink-0 text-text-secondary">
                    <LocalTime ms={m.kickoff} format="dayTime" />
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {price !== undefined && (
        <div className="mt-4 flex items-center justify-between border-t border-hairline pt-4">
          <span className="text-caption text-text-secondary">
            Price <Change value={card.change} />
          </span>
          <Price value={price} className="text-title" />
        </div>
      )}
      <div className="mt-4 space-y-2">{children}</div>
    </Sheet>
  );
}
