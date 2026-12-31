"use client";

import { useEffect, useState } from "react";
import { searchMarket, type CardView, type MarketCard, type MarketFilter } from "@/app/actions/squad";
import { inputClass } from "@/components/AuthForm";
import { Icon } from "@/components/icons";
import { COMPETITIONS } from "@/lib/data/competitions";
import { coins } from "@/lib/format";
import { POSITIONS, type Position } from "@/lib/squad/players";
import { Change, Price, Row } from "./Footballer";

const LEAGUES = COMPETITIONS.filter((c) => !c.knockout);
const SORTS: { id: MarketFilter["sort"]; label: string }[] = [
  { id: "rating", label: "Best rated" },
  { id: "points", label: "Most points" },
  { id: "rising", label: "Price rising" },
  { id: "cheap", label: "Lowest price" },
];

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`pressable h-9 shrink-0 rounded-full px-3.5 text-caption font-semibold ${on ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
      {children}
    </button>
  );
}

/** Every normal footballer, always available to everyone. Special cards are only in the promo. */
export function Market({ money, owned, level, position: fixed, onPick }: { money: number; owned: Set<string>; level: number; position?: Position; onPick: (c: CardView) => void }) {
  const [position, setPosition] = useState<Position | undefined>(fixed);
  const [leagueId, setLeague] = useState("");
  const [search, setSearch] = useState("");
  const [affordable, setAffordable] = useState(true);
  const [sort, setSort] = useState<MarketFilter["sort"]>("rating");
  const [found, setFound] = useState<{ cards: MarketCard[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);

  const filter: Omit<MarketFilter, "offset"> = { position, leagueId: leagueId || undefined, search, maxPrice: affordable ? money : undefined, sort };
  const key = JSON.stringify(filter);

  useEffect(() => {
    let gone = false;
    const t = setTimeout(
      () => {
        searchMarket({ ...(JSON.parse(key) as Omit<MarketFilter, "offset">), offset: 0 })
          .then((r) => {
            if (gone) return;
            setFound(r);
            setFailed(false);
          })
          .catch(() => !gone && setFailed(true));
      },
      search ? 250 : 0,
    );
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [key, search]);

  async function loadMore() {
    if (!found) return;
    setMore(true);
    try {
      const r = await searchMarket({ ...filter, offset: found.cards.length });
      setFound((f) => (f ? { total: r.total, cards: [...f.cards, ...r.cards.filter((c) => !f.cards.some((x) => x.cardId === c.cardId))] } : f));
    } catch {
      setFailed(true);
    } finally {
      setMore(false);
    }
  }

  return (
    <div>
      <div className="relative">
        <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-tertiary" />
        <input aria-label="Search footballers or clubs" placeholder="Footballer or club" className={`${inputClass} pl-10`} value={search} maxLength={40} autoComplete="off" spellCheck={false} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="no-scrollbar mouse-wrap -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
        <Chip on={affordable} onClick={() => setAffordable(!affordable)}>
          I can afford
        </Chip>
        {!fixed &&
          POSITIONS.map((p) => (
            <Chip key={p} on={position === p} onClick={() => setPosition(position === p ? undefined : p)}>
              {p}
            </Chip>
          ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <select aria-label="League" value={leagueId} onChange={(e) => setLeague(e.target.value)} className={inputClass}>
          <option value="">All leagues</option>
          {LEAGUES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as MarketFilter["sort"])} className={inputClass}>
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {failed && <p className="mt-6 text-center text-caption text-loss" role="alert">We couldn&apos;t load the market. Check your connection and try again.</p>}
      {!found && !failed && <div className="h-80" role="status" aria-label="Loading footballers" />}
      {found && (
        <>
          <p className="tabular mt-4 text-caption text-text-tertiary">
            {coins(found.total)} {found.total === 1 ? "footballer" : "footballers"}
          </p>
          <ul className="divide-y divide-hairline">
            {found.cards.map((c) => (
              <li key={c.cardId}>
                <button type="button" onClick={() => onPick(c)} className="w-full">
                  <Row card={c}>
                    <span className="flex shrink-0 flex-col items-end">
                      {owned.has(c.cardId) ? <span className="text-caption font-semibold text-text-secondary">Yours</span> : <Price value={c.price} className="text-body" />}
                      <span className="tabular inline-flex items-center gap-1 text-micro text-text-tertiary">
                        {c.level > level ? (
                          <>
                            <Icon name="lock" size={11} /> Level {c.level}
                          </>
                        ) : (
                          c.points > 0 && `${c.points} pts`
                        )}
                        <Change value={c.change} />
                      </span>
                    </span>
                  </Row>
                </button>
              </li>
            ))}
          </ul>
          {found.total === 0 && <p className="py-10 text-center text-caption text-text-secondary">No footballers match. Try another league or turn off “I can afford”.</p>}
          {found.cards.length < found.total && (
            <button type="button" disabled={more} onClick={() => void loadMore()} className="pressable mt-3 h-11 w-full rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60">
              {more ? "Loading…" : "Show more"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
