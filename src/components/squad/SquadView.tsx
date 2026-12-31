"use client";

import { useEffect, useState } from "react";
import { buyCard, fillSquad, releaseCard, saveLineup, type CardView, type MySquad, type OwnedCard, type SquadResult } from "@/app/actions/squad";
import { CoinMark, Icon } from "@/components/icons";
import { Jersey } from "@/components/card/Jersey";
import { LocalTime } from "@/components/LocalTime";
import { coins } from "@/lib/format";
import { BENCH_SIZE, levelNeeded, MAX_OWNED, START_BUDGET } from "@/lib/squad/config";
import { changeFormation, chemistry, FORMATIONS, placeCard, slots, swapCard, type Formation, type Lineup } from "@/lib/squad/lineup";
import { Battles } from "./Battles";
import { CardSheet } from "./CardSheet";
import { Price, Row } from "./Footballer";
import { JerseyPicker } from "./JerseyPicker";
import { Market } from "./Market";
import { Pitch } from "./Pitch";
import { PromoView } from "./PromoView";
import { ReadyMade } from "./ReadyMade";
import { Results } from "./Results";
import { Sheet } from "./Sheet";
import { TeamJersey } from "./TeamJersey";

const TABS = ["Team", "Market", "Promo", "Battles"] as const;
type Tab = (typeof TABS)[number];

type Open =
  | { is: "card"; card: CardView; price?: number }
  /** Choose who takes a place in the eleven. */
  | { is: "fill"; slot: number }
  | { is: "bench" }
  | { is: "jersey" }
  /** Choose which starter makes way for this card. */
  | { is: "start"; card: OwnedCard }
  | null;

const primary = "pressable h-12 w-full rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-60";
const secondary = "pressable h-12 w-full rounded-full border border-hairline-strong text-body font-semibold disabled:opacity-60";

export function SquadView({ squad, reload }: { squad: MySquad; reload: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>("Team");
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState(false);
  // Shows a line-up change at once while the server saves it.
  const [draft, setDraft] = useState<Lineup | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const lineup = draft ?? squad.lineup;
  const chem = draft ? chemistry(draft.starters) : squad.chemistry;
  const owned = new Map(squad.cards.map((c) => [c.cardId, c]));
  const ownedIds = new Set(owned.keys());
  const inTeam = new Set([...lineup.starters, ...lineup.bench].filter(Boolean));
  const cover = squad.cards.filter((c) => !inTeam.has(c.cardId));
  const places = slots(lineup.formation);
  const missing = lineup.starters.filter((id) => !id).length;
  const money = squad.budget + Math.max(0, squad.coins);

  const show = (next: Open) => {
    setError(null);
    setConfirmRelease(false);
    setOpen(next);
  };

  async function run(action: () => Promise<SquadResult>, done?: string) {
    setBusy(true);
    setError(null);
    try {
      const r = await action();
      if (!r.ok) {
        setError(r.error);
        return false;
      }
      setOpen(null);
      if (done) setToast(done);
      await reload();
      return true;
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function change(next: Lineup) {
    if (next === lineup) return;
    setDraft(next);
    setOpen(null);
    await run(() => saveLineup(next));
    setDraft(null);
  }

  /** Puts an owned card in the eleven: straight in if there is room, otherwise ask who makes way. */
  function start(card: OwnedCard) {
    const free = lineup.starters.findIndex((id, i) => !id && places[i] === card.position);
    if (free >= 0) void change(swapCard(lineup, free, card.cardId));
    else show({ is: "start", card });
  }

  const buy = (card: CardView, slot?: number) => run(() => buyCard(card.cardId, slot), `${card.shortName} joins your team`);

  return (
    <TeamJersey value={squad.team.jersey}>
      <div className="pt-4">
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Change the team jersey" onClick={() => show({ is: "jersey" })} className="pressable relative w-13 shrink-0">
            <Jersey id={squad.team.jersey} small />
            <span className="absolute -right-1 -bottom-0.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-on-accent">
              <Icon name="shirt" size={12} />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-title font-semibold">{squad.team.name}</h2>
            <p className="text-caption text-text-secondary">
              {squad.open ? (
                <>
                  Locks <LocalTime ms={squad.open.deadline} format="dayTime" />
                </>
              ) : (
                "The last gameweek has started"
              )}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-micro text-text-tertiary">Team budget</p>
            <Price value={squad.budget} className="text-title" />
          </div>
        </div>

        <div role="tablist" className="mt-4 grid grid-cols-4 rounded-full bg-surface p-1 text-caption font-semibold">
          {TABS.map((t) => {
            const waiting = t === "Battles" ? squad.battles.some((b) => b.state === "pending" && !b.iChallenged) : t === "Promo" && squad.promo?.cards.some((c) => !c.owned && squad.level >= c.challenge.level && c.progress >= c.challenge.target);
            return (
              <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => { setTab(t); setError(null); }} className={`relative h-9 rounded-full transition-colors ${tab === t ? "bg-accent text-on-accent" : "text-text-secondary"}`}>
                {t}
                {waiting && <span className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-loss" aria-label="needs your attention" />}
              </button>
            );
          })}
        </div>
        {error && !open && <p className="mt-3 text-caption text-loss" role="alert">{error}</p>}

        <div className="mt-5">
          {tab === "Team" && (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <select
                  aria-label="Formation"
                  value={lineup.formation}
                  disabled={busy || !squad.open}
                  onChange={(e) => void change(changeFormation(lineup, e.target.value as Formation))}
                  className="tabular h-9 rounded-full border border-hairline-strong bg-bg px-3 text-caption font-semibold"
                >
                  {Object.keys(FORMATIONS).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <p className="tabular text-caption text-text-secondary">
                  Chemistry <span className="font-semibold text-text">{chem.total}</span>/33 · +{((chem.total / 33) * 10).toFixed(1)}% points
                </p>
              </div>
              <Pitch
                lineup={lineup}
                cards={squad.cards}
                chemistry={chem.byCard}
                onSlot={(slot) => {
                  const id = lineup.starters[slot];
                  show(id ? { is: "card", card: owned.get(id)! } : { is: "fill", slot });
                }}
                onBench={(i) => {
                  const id = lineup.bench[i];
                  show(id ? { is: "card", card: owned.get(id)! } : { is: "bench" });
                }}
              />
              {missing > 0 && squad.open && <p className="mt-4 text-caption text-text-secondary">{missing === 1 ? "One place is" : `${missing} places are`} empty. Tap a plus to fill it before the gameweek locks.</p>}
              {squad.cards.length === 0 && squad.budget === START_BUDGET && (
                <div className="mt-4">
                  <ReadyMade take={(n) => run(() => fillSquad(n))} />
                </div>
              )}
              {cover.length > 0 && (
                <section className="mt-6">
                  <h3 className="text-body font-semibold">Not in the team</h3>
                  <ul className="divide-y divide-hairline">
                    {cover.map((c) => (
                      <li key={c.cardId}>
                        <button type="button" className="w-full" onClick={() => show({ is: "card", card: c })}>
                          <Row card={c}>
                            <Icon name="chevronRight" size={16} className="text-text-tertiary" />
                          </Row>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <Results results={squad.results} known={squad.cards} />
            </>
          )}

          {tab === "Market" && (
            <>
              <p className="mb-4 text-caption text-text-secondary">
                You can spend <span className="tabular font-semibold text-text">{coins(money)}</span>: your team budget first, then your coins. You own {squad.cards.length} of {MAX_OWNED}. Prices follow form and move up to 5% after each gameweek.
              </p>
              <Market money={money} owned={ownedIds} level={squad.level} onPick={(card) => show({ is: "card", card, price: ownedIds.has(card.cardId) ? undefined : card.price })} />
            </>
          )}
          {tab === "Promo" && <PromoView promo={squad.promo} level={squad.level} open={(card) => show({ is: "card", card })} done={async (name) => { setToast(`${name} joins your team`); await reload(); }} />}
          {tab === "Battles" && <Battles battles={squad.battles} open={squad.open} reload={reload} />}
        </div>

        {open?.is === "card" && (
          <CardSheet card={open.card} price={open.price} onClose={() => setOpen(null)}>
            {open.price !== undefined && !ownedIds.has(open.card.cardId) ? (
              <BuyButton card={open.card} price={open.price} squad={squad} money={money} busy={busy} onBuy={() => void buy(open.card)} />
            ) : (
              (() => {
                const mine = owned.get(open.card.cardId);
                if (!mine || !squad.open) return null;
                const id = mine.cardId;
                const slot = lineup.starters.indexOf(id);
                return (
                  <>
                    {slot >= 0 && lineup.captain !== id && (
                      <button type="button" disabled={busy} className={primary} onClick={() => void change({ ...lineup, captain: id })}>
                        Make captain (double points)
                      </button>
                    )}
                    {slot >= 0 && (
                      <button type="button" disabled={busy} className={secondary} onClick={() => show({ is: "fill", slot })}>
                        Replace
                      </button>
                    )}
                    {slot < 0 && (
                      <button type="button" disabled={busy} className={primary} onClick={() => start(mine)}>
                        Put in the eleven
                      </button>
                    )}
                    {!inTeam.has(id) && lineup.bench.length < BENCH_SIZE && (
                      <button type="button" disabled={busy} className={secondary} onClick={() => void change({ ...lineup, bench: [...lineup.bench, id] })}>
                        Add to the bench
                      </button>
                    )}
                    {mine.release !== null &&
                      (confirmRelease ? (
                        <button type="button" disabled={busy} className={`${secondary} text-loss`} onClick={() => void run(() => releaseCard(id), `${mine.shortName} released`)}>
                          {busy ? "Releasing…" : `Yes, release for ${coins(mine.release)}`}
                        </button>
                      ) : (
                        <button type="button" className="h-11 w-full text-body font-semibold text-text-secondary" onClick={() => setConfirmRelease(true)}>
                          Release for {coins(mine.release)}
                        </button>
                      ))}
                    {confirmRelease && <p className="text-center text-micro text-text-tertiary">You get back 70% of what you paid at first, falling to 50% over four gameweeks. It goes to your team budget.</p>}
                  </>
                );
              })()
            )}
            {error && <p className="text-caption text-loss" role="alert">{error}</p>}
          </CardSheet>
        )}

        {open?.is === "fill" && squad.open && (
          <Sheet label="Choose a footballer" onClose={() => setOpen(null)}>
            <Fill
              title={`Choose a ${{ GK: "goalkeeper", DEF: "defender", MID: "midfielder", FWD: "forward" }[places[open.slot]]}`}
              mine={squad.cards.filter((c) => c.position === places[open.slot] && !lineup.starters.includes(c.cardId))}
              onMine={(c) => void change(swapCard(lineup, open.slot, c.cardId))}
            >
              <Market money={money} owned={ownedIds} level={squad.level} position={places[open.slot]} onPick={(card) => show({ is: "card", card, price: ownedIds.has(card.cardId) ? undefined : card.price })} />
            </Fill>
          </Sheet>
        )}

        {open?.is === "bench" && squad.open && (
          <Sheet label="Add a substitute" onClose={() => setOpen(null)}>
            <Fill title="Add a substitute" mine={cover} onMine={(c) => void change(lineup.bench.length < BENCH_SIZE ? { ...lineup, bench: [...lineup.bench, c.cardId] } : placeCard(lineup, c.cardId))}>
              <Market money={money} owned={ownedIds} level={squad.level} onPick={(card) => show({ is: "card", card, price: ownedIds.has(card.cardId) ? undefined : card.price })} />
            </Fill>
          </Sheet>
        )}

        {open?.is === "start" && (
          <Sheet label="Who makes way?" onClose={() => setOpen(null)}>
            <h2 className="text-title font-semibold">Who makes way for {open.card.shortName}?</h2>
            <ul className="mt-2 divide-y divide-hairline">
              {lineup.starters.map((id, slot) => {
                const c = owned.get(id);
                if (!c || places[slot] !== open.card.position) return null;
                return (
                  <li key={id}>
                    <button type="button" disabled={busy} className="w-full" onClick={() => void change(swapCard(lineup, slot, open.card.cardId))}>
                      <Row card={c} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Sheet>
        )}

        {open?.is === "jersey" && <JerseyPicker current={squad.team.jersey} onClose={() => setOpen(null)} onDone={reload} />}

        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-5">
          {toast && <p className="animate-rise rounded-full bg-accent px-4 py-2 text-caption font-semibold text-on-accent shadow-lg">{toast}</p>}
        </div>
      </div>
    </TeamJersey>
  );
}

function Fill({ title, mine, onMine, children }: { title: string; mine: OwnedCard[]; onMine: (c: OwnedCard) => void; children: React.ReactNode }) {
  return (
    <>
      <h2 className="text-title font-semibold">{title}</h2>
      {mine.length > 0 && (
        <>
          <h3 className="mt-4 text-caption font-medium text-text-secondary">Yours</h3>
          <ul className="divide-y divide-hairline">
            {mine.map((c) => (
              <li key={c.cardId}>
                <button type="button" className="w-full" onClick={() => onMine(c)}>
                  <Row card={c} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mt-5 mb-3 text-caption font-medium text-text-secondary">Transfer market</h3>
      {children}
    </>
  );
}

function BuyButton({ card, price, squad, money, busy, onBuy }: { card: CardView; price: number; squad: MySquad; money: number; busy: boolean; onBuy: () => void }) {
  const need = levelNeeded(card.rating);
  if (!squad.open) return <p className="text-center text-caption text-text-secondary">The market opens again next season.</p>;
  if (squad.level < need)
    return (
      <p className="flex items-center justify-center gap-2 py-2 text-caption text-text-secondary">
        <Icon name="lock" size={16} /> Reach level {need} to buy this footballer. You&apos;re level {squad.level}.
      </p>
    );
  if (price > money)
    return (
      <p className="py-2 text-center text-caption text-text-secondary">
        You need <span className="tabular font-semibold text-text">{coins(price - money)}</span> more. Win bets or release a footballer to get there.
      </p>
    );
  const fromCoins = Math.max(0, price - squad.budget);
  return (
    <>
      <button type="button" disabled={busy} onClick={onBuy} className={`${primary} flex items-center justify-center gap-1.5`}>
        {busy ? (
          "Buying…"
        ) : (
          <>
            Buy for <CoinMark size={13} /> <span className="tabular">{coins(price)}</span>
          </>
        )}
      </button>
      <p className="tabular text-center text-micro text-text-tertiary">
        {fromCoins > 0 ? `${price - fromCoins > 0 ? `${coins(price - fromCoins)} from your team budget and ` : ""}${coins(fromCoins)} from your coins` : "From your team budget"}
      </p>
    </>
  );
}
