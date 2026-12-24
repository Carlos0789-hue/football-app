"use client";

import { useState } from "react";
import { cardViews, type CardView, type GameweekResult } from "@/app/actions/squad";
import { Icon } from "@/components/icons";
import { coins } from "@/lib/format";
import { Price } from "./Footballer";
import { Pitch } from "./Pitch";
import { Sheet } from "./Sheet";

/** Points from every gameweek played, each with the line-up that earned them. */
export function Results({ results, known }: { results: GameweekResult[]; known: CardView[] }) {
  const [open, setOpen] = useState<{ result: GameweekResult; cards: CardView[] } | null>(null);
  if (!results.length) return null;

  async function show(result: GameweekResult) {
    const ids = [...result.lineup.starters, ...result.lineup.bench].filter(Boolean);
    const have = known.filter((c) => ids.includes(c.cardId));
    const sold = ids.filter((id) => !have.some((c) => c.cardId === id));
    const rest = sold.length ? await cardViews(sold).catch(() => []) : [];
    setOpen({ result, cards: [...have, ...rest] });
  }

  return (
    <section className="mt-8">
      <h3 className="text-title font-semibold">Gameweeks</h3>
      <ul className="mt-1 divide-y divide-hairline">
        {results.map((r) => (
          <li key={r.gameweek}>
            <button type="button" onClick={() => void show(r)} className="flex min-h-15 w-full items-center gap-3 py-2.5 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">Gameweek {r.gameweek}</span>
                <span className="tabular block text-caption text-text-secondary">
                  {r.final ? (
                    <>
                      <Price value={r.score.coins} className="font-medium" /> earned
                    </>
                  ) : (
                    <>
                      <span className="live-dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-live align-middle" />
                      {r.played} of {r.matches} matches finished
                    </>
                  )}
                </span>
              </span>
              <span className="tabular text-heading font-semibold">{r.score.points}</span>
              <span className="text-caption text-text-tertiary">pts</span>
              <Icon name="chevronRight" size={16} className="text-text-tertiary" />
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <Sheet label={`Gameweek ${open.result.gameweek}`} onClose={() => setOpen(null)}>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-title font-semibold">Gameweek {open.result.gameweek}</h2>
            <p className="tabular text-caption text-text-secondary">
              <span className="text-heading font-semibold text-text">{open.result.score.points}</span> pts{open.result.score.chemistryPoints > 0 && `, ${open.result.score.chemistryPoints} from chemistry`}
            </p>
          </div>
          {open.result.score.coins > 0 && (
            <p className="tabular -mt-2 mb-4 text-caption text-text-secondary">
              <Price value={open.result.score.coins} /> {open.result.final ? "earned" : "so far"}
              {open.result.score.bonusCoins > 0 && <span className="text-gold">, {coins(open.result.score.bonusCoins)} of them from special cards</span>}
            </p>
          )}
          <Pitch lineup={open.result.lineup} cards={open.cards} score={open.result.score} />
        </Sheet>
      )}
    </section>
  );
}
