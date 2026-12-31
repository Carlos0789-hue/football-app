"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { loadCardSummary, type CardSummary } from "@/app/actions/card";
import { createClanCup, enterPublicCup, joinClanCup, loadCups, type CupCard, type CupsData } from "@/app/actions/cups";
import { Field, inputClass } from "@/components/AuthForm";
import { Jersey } from "@/components/card/Jersey";
import { Sheet } from "@/components/clans/Sheet";
import { ErrorLine, lineButton, SectionLabel, smallSolid, solidButton } from "@/components/clans/ui";
import { GemMark, GemPrice } from "@/components/gems/GemMark";
import { PlayerName } from "@/components/gems/Player";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/LocalTime";
import { TrophyArt, TrophyDefs } from "@/components/trophies/TrophyArt";
import { CLAN_CUP_PRICE, CUP_COMPETITIONS, CUP_PICKS, CUP_ROUNDS, cupOnSale, OPEN_DAYS, PUBLIC_RULES, publicCup, TICKET_PRICE, TICKET_TASKS, type CupRules, type PublicCup } from "@/lib/cups/cups";
import { euros } from "@/lib/gems/catalog";
import { useStore } from "@/state/store";

const RETRY = "We couldn't reach the server. Try again.";

export function CupsView() {
  const { mode } = useStore();
  const [data, setData] = useState<CupsData | null>(null);
  const [card, setCard] = useState<CardSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [making, setMaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The cup a visitor sees; players get theirs from the server. */
  const [preview, setPreview] = useState<PublicCup | null>(null);
  const close = useCallback(() => setMaking(false), []);

  const load = useCallback(
    () =>
      loadCups()
        .then((d) => {
          setData(d);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the calendar is only known in the browser
    if (mode === "practice") setPreview(cupOnSale(Date.now()) ?? null);
    if (mode !== "account") return;
    void load();
    loadCardSummary().then((c) => setCard(c.signedIn ? c.card : null)).catch(() => {});
  }, [mode, load]);

  async function join(id: string) {
    const r = await joinClanCup(id, true).catch(() => ({ ok: false as const, error: RETRY }));
    setError(r.ok ? null : r.error);
    void load();
  }

  const open = data?.cups.filter((c) => !c.joined && c.status === "open") ?? [];
  const running = data?.cups.filter((c) => c.joined && c.status !== "done" && c.id !== data.offer?.id) ?? [];
  const over = data?.cups.filter((c) => c.joined && c.status === "done") ?? [];
  const cup = data ? publicCup(data.offer?.edition ?? null) : preview;

  return (
    <div className="mx-auto max-w-[560px] px-5">
      <TrophyDefs />
      {mode === "loading" || (mode === "account" && !data && !failed) ? <div className="-mx-5 aspect-[6/5] bg-surface" aria-busy="true" /> : null}
      {cup && <PublicOffer key={cup.id} cup={cup} data={data} card={card} reload={load} />}

      {failed && (
        <div className="py-12 text-center">
          <p className="text-body text-text-secondary">The cups didn&apos;t load.</p>
          <button type="button" onClick={() => void load()} className={`${lineButton} mx-auto mt-3 max-w-[200px]`}>Try again</button>
        </div>
      )}

      <CupList title="Your cups" cups={running} />
      <ErrorLine>{error}</ErrorLine>

      {!failed && (data || mode === "practice") && (
        <section className="mt-11 flex items-center gap-4">
          <TrophyArt id="clan-cup" won className="block w-[128px] shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-heading font-bold">Clan cup</h2>
            <p className="mt-0.5 text-caption text-text-secondary">One of you pays, the whole clan plays free. Knockout or league, your rules.</p>
            {data?.clans.length ? (
              <button type="button" onClick={() => setMaking(true)} className={`${smallSolid} mt-3 inline-flex items-center gap-1`}>Set one up <GemPrice value={CLAN_CUP_PRICE} size={12} /></button>
            ) : (
              <Link href="/community?tab=clans" className={`${smallSolid} mt-3 inline-grid place-items-center`}>Find a clan first</Link>
            )}
            <p className="tabular mt-1.5 text-micro text-text-secondary">{euros(CLAN_CUP_PRICE)} for everyone together</p>
          </div>
        </section>
      )}
      {open.length > 0 && (
        <section className="mt-6">
          <SectionLabel>Open in your clan</SectionLabel>
          <ul className="divide-y divide-hairline">
            {open.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <Link href={`/cups/${c.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{c.name}</span>
                  <span className="tabular block truncate text-caption text-text-secondary">{c.players} in · {c.host ? <>paid for by <PlayerName name={c.host} /></> : c.clan}</span>
                </Link>
                <button type="button" onClick={() => void join(c.id)} className={smallSolid}>Join free</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!data?.winners.length && (
        <section className="mt-11">
          <h2 className="text-title font-semibold">Winners</h2>
          <ul className="no-scrollbar -mx-5 mt-3 flex gap-3 overflow-x-auto px-5">
            {data.winners.map((w) => (
              <li key={w.edition} className="w-[190px] shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork */}
                <img src={`/cups/${w.edition}-small.webp`} alt="" loading="lazy" className="block aspect-[3/2] w-full rounded-[var(--radius-md)] object-cover" />
                <p className="mt-2 truncate text-body font-semibold"><PlayerName name={w.name} /></p>
                <p className="text-caption text-text-secondary">{w.cup}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <CupList title="Finished" cups={over} />
      {making && !!data?.clans.length && <CupForm gems={data.gems} clans={data.clans} onClose={close} />}
    </div>
  );
}

/** The public cup with tickets on sale: what it is, what the ticket holds and how to get one. */
function PublicOffer({ cup, data, card, reload }: { cup: PublicCup; data: CupsData | null; card: CardSummary | null; reload: () => Promise<void> }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offer = data?.offer ?? null;
  const tasks = Math.min(offer?.tasks ?? 0, TICKET_TASKS);
  const short = TICKET_PRICE - (data?.gems ?? 0);

  async function enter(how: "gems" | "tasks") {
    if (!offer) return;
    setBusy(true);
    const r = await enterPublicCup(offer.id, how).catch(() => ({ ok: false as const, error: RETRY }));
    setError(r.ok ? null : r.error);
    await reload();
    setSure(false);
    setBusy(false);
  }

  return (
    <section>
      <div className="relative -mx-5 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork */}
        <img src={`/cups/${cup.id}.webp`} alt="" className="block aspect-[6/5] w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 h-1/5 bg-gradient-to-t from-bg to-transparent" />
      </div>
      <div className="relative text-center">
        <h2 className="font-display text-display font-bold">{cup.name}</h2>
        <p className="text-caption text-text-secondary">{cup.about}</p>
      </div>
      <p className="tabular mt-2 text-center text-caption font-semibold">
        {offer ? <>Starts <LocalTime ms={offer.firstKickoff} format="dayTime" />{offer.players > 0 && ` · ${offer.players} ${offer.players === 1 ? "player" : "players"} in`}</> : <>Starts <LocalTime ms={cup.starts} format="day" /></>}
      </p>

      <div className="mt-5 grid grid-cols-[124px_1fr] items-center gap-4">
        <Jersey id={`cup-${cup.id}`} name={card?.shirtName ?? "You"} number={card?.shirtNumber ?? 10} />
        <div>
          <p className="text-body font-semibold">{offer?.joined ? "This jersey is yours" : "Your ticket includes this jersey"}</p>
          <p className="mt-1 text-caption text-text-secondary">It only comes with this cup and never returns to the shop.</p>
          <p className="mt-2 text-caption text-text-secondary">{PUBLIC_RULES.rounds} rounds of {PUBLIC_RULES.picks} matches. Most correct picks wins the trophy and a place among the winners.</p>
        </div>
      </div>

      <div className="mt-5">
        {!data ? (
          <Link href="/signup" className={solidButton}>Create an account to play</Link>
        ) : offer?.joined ? (
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/cups/${offer.id}`} className={solidButton}>Make your picks</Link>
            <Link href="/card" className={lineButton}>Wear the jersey</Link>
          </div>
        ) : (
          <>
            {tasks >= TICKET_TASKS ? (
              <button type="button" disabled={busy} onClick={() => void enter("tasks")} className={solidButton}>{busy ? "One moment…" : "Use the ticket you earned"}</button>
            ) : short > 0 ? (
              <p className="grid h-12 place-items-center rounded-full bg-surface-raised text-body font-semibold text-text-secondary">You need {short} more gems</p>
            ) : (
              <button type="button" disabled={busy} onClick={() => (sure ? void enter("gems") : setSure(true))} className={`${solidButton} gap-1.5`}>
                {busy ? "One moment…" : <>{sure ? "Yes, spend" : "Get your ticket"} <GemPrice value={TICKET_PRICE} size={15} /> <span className="font-medium opacity-65">({euros(TICKET_PRICE)})</span></>}
              </button>
            )}
            {tasks < TICKET_TASKS && (
              <div className="mt-4">
                <p className="tabular flex justify-between text-caption">
                  <span className="font-semibold">Or earn it free</span>
                  <span className="text-text-secondary">{tasks} of {TICKET_TASKS} daily tasks</span>
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-label="Daily tasks for a free ticket" aria-valuemin={0} aria-valuemax={TICKET_TASKS} aria-valuenow={tasks}>
                  <div className="h-full rounded-full bg-text" style={{ width: `${(tasks / TICKET_TASKS) * 100}%` }} />
                </div>
              </div>
            )}
          </>
        )}
        <ErrorLine>{error}</ErrorLine>
      </div>
    </section>
  );
}

function CupList({ title, cups }: { title: string; cups: CupCard[] }) {
  if (!cups.length) return null;
  return (
    <section className="mt-9">
      <SectionLabel>{title}</SectionLabel>
      <ul className="divide-y divide-hairline">
        {cups.map((c) => (
          <li key={c.id}>
            <Link href={`/cups/${c.id}`} className="pressable flex items-center gap-3 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork */}
              <img src={c.edition ? `/cups/${c.edition}-small.webp` : "/cups/trophy-clan.webp"} alt="" loading="lazy" className={`h-14 w-[84px] shrink-0 rounded-[var(--radius-sm)] ${c.edition ? "object-cover" : "bg-surface object-contain py-1"}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold">{c.name}</span>
                <span className="tabular block truncate text-caption text-text-secondary">
                  {c.status === "done" ? (c.winner ? <>Won by <PlayerName name={c.winner} /></> : "No winner") : `${c.players} ${c.players === 1 ? "player" : "players"}${c.status === "open" ? ", not started" : ""}`}
                </span>
              </span>
              {c.toPick && <span className="rounded-full bg-accent px-2.5 py-1 text-micro font-semibold text-on-accent">Pick now</span>}
              <Icon name="chevronRight" size={18} className="shrink-0 text-text-tertiary" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CupForm({ gems, clans, onClose }: { gems: number; clans: CupsData["clans"]; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState<CupRules>({ name: "", format: "knockout", rounds: 3, competition: "all", picks: 5 });
  const [clan, setClan] = useState(clans[0].id);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (part: Partial<CupRules>) => {
    setV((x) => ({ ...x, ...part }));
    setSure(false);
    setError(null);
  };
  const short = CLAN_CUP_PRICE - gems;

  return (
    <Sheet title="Set up a clan cup" onClose={onClose}>
      <form
        className="mt-4 space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (v.name.trim().length < 3) return setError("Give your cup a name first.");
          if (!sure) return setSure(true);
          setBusy(true);
          const r = await createClanCup(clan, v).catch(() => ({ ok: false as const, error: RETRY }));
          if (r.ok) return router.push(`/cups/${r.value}`);
          setBusy(false);
          setSure(false);
          setError(r.error);
        }}
      >
        {clans.length > 1 && (
          <Field label="Clan">
            <select className={inputClass} value={clan} onChange={(e) => { setClan(e.target.value); setSure(false); }}>
              {clans.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Name">
          <input className={inputClass} value={v.name} maxLength={24} placeholder="Boot Room Cup" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Choice label="Format" value={v.format} options={[["knockout", "Knockout"], ["league", "League"]]} onPick={(format) => set({ format })} hint={v.format === "knockout" ? "One against one. The loser is out, the winner goes on to the final." : "Everybody plays every round. Most correct picks overall wins."} />
        {v.format === "league" && <Choice label="Rounds" value={v.rounds} options={CUP_ROUNDS.map((r) => [r, String(r)])} onPick={(rounds) => set({ rounds })} />}
        <Choice label="Matches each round" value={v.picks} options={CUP_PICKS.map((p) => [p, String(p)])} onPick={(picks) => set({ picks })} />
        <Field label="Which matches">
          <select className={inputClass} value={v.competition} onChange={(e) => set({ competition: e.target.value })}>
            {CUP_COMPETITIONS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <div>
          <ErrorLine>{error}</ErrorLine>
          {short > 0 ? (
            <p className="grid h-12 place-items-center rounded-full bg-surface-raised text-body font-semibold text-text-secondary">You need {short.toLocaleString("en-GB")} more gems</p>
          ) : (
            <button type="submit" disabled={busy} className={`${solidButton} gap-1.5`}>
              {busy ? "One moment…" : <>{sure ? "Yes, spend" : "Pay for the clan,"} <GemPrice value={CLAN_CUP_PRICE} size={15} /> <span className="font-medium opacity-65">({euros(CLAN_CUP_PRICE)})</span></>}
            </button>
          )}
          <p className="tabular mt-2 text-center text-caption text-text-secondary">
            You have <GemMark size={11} className="inline" /> {gems.toLocaleString("en-GB")}. All gems come back if you call it off before it starts, or if it hasn&apos;t started after {OPEN_DAYS} days.
          </p>
        </div>
      </form>
    </Sheet>
  );
}

function Choice<T extends string | number>({ label, value, options, onPick, hint }: { label: string; value: T; options: (readonly [T, string])[]; onPick: (v: T) => void; hint?: string }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <p className="mb-1.5 text-caption font-medium text-text-secondary">{label}</p>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {options.map(([id, text]) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onPick(id)} className={`pressable h-11 rounded-[var(--radius-sm)] text-body font-semibold ${value === id ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
            {text}
          </button>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-caption text-text-secondary">{hint}</p>}
    </div>
  );
}
