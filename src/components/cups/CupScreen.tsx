"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cancelCup, joinClanCup, loadCup, saveCupPicks, startCup, type CupData, type CupRound, type CupTie } from "@/app/actions/cups";
import { ConfirmButton, ErrorLine, lineButton, SectionLabel, solidButton } from "@/components/clans/ui";
import { PlayerName } from "@/components/gems/Player";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/LocalTime";
import { TrophyArt, TrophyDefs } from "@/components/trophies/TrophyArt";
import { byRank, competitionName, MAX_GOALS, MIN_PLAYERS, publicCup, roundName, type DuelPick } from "@/lib/cups/cups";
import { useStore } from "@/state/store";

type Result = { ok: true } | { ok: false; error: string };
type Act = (work: () => Promise<Result>) => Promise<boolean>;

export function CupScreen({ id }: { id: string }) {
  const { mode } = useStore();
  const [cup, setCup] = useState<CupData | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCup(await loadCup(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);
  useEffect(() => {
    if (mode === "loading") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the cup once the player is known
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 30_000);
    return () => clearInterval(t);
  }, [mode, load]);

  const act: Act = async (work) => {
    setBusy(true);
    const r = await work().catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
    setError(r.ok ? null : r.error);
    await load();
    setBusy(false);
    return r.ok;
  };

  if (cup === undefined && !failed) return <div className="h-60" aria-busy="true" />;
  if (!cup)
    return (
      <div className="py-20 text-center">
        <p className="text-title font-semibold">{failed ? "This cup didn't load" : "This cup is for its clan"}</p>
        <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">{failed ? "Try again in a moment." : "Only members of the clan can see it. If you are one, sign in first."}</p>
        {failed ? <button type="button" onClick={() => void load()} className={`${lineButton} mx-auto mt-5 max-w-[200px]`}>Try again</button> : <Link href="/cups" className={`${lineButton} mx-auto mt-5 max-w-[200px]`}>All cups</Link>}
      </div>
    );

  const { rules } = cup;
  return (
    <div className="pt-5 pb-6">
      <TrophyDefs />
      {cup.edition ? (
        <header className="-mt-5">
          <div className="relative -mx-5">
            {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork */}
          <img src={`/cups/${cup.edition}.webp`} alt="" className="block aspect-[3/2] w-full object-cover object-[50%_80%]" />
            <div className="absolute inset-x-0 bottom-0 h-1/5 bg-gradient-to-t from-bg to-transparent" />
          </div>
          <h1 className="font-display text-display font-bold">{rules.name}</h1>
          <p className="tabular text-caption text-text-secondary">{cup.total} {cup.total === 1 ? "player" : "players"} · {rules.rounds} rounds · {rules.picks} matches a round</p>
        </header>
      ) : (
        <header className="flex items-center gap-4">
          <TrophyArt id="clan-cup" won className="block w-[84px] shrink-0" />
          <div className="min-w-0">
            <h1 className="font-display text-heading font-bold break-words">{rules.name}</h1>
            <p className="text-caption text-text-secondary">
              {rules.format === "knockout" ? "Knockout" : `League, ${rules.rounds} rounds`} · {rules.picks} matches a round · {competitionName(rules.competition)}
            </p>
            {cup.host && <p className="mt-0.5 text-caption text-text-secondary">Paid for by <span className="font-semibold text-text"><PlayerName name={cup.host} /></span>{cup.clan && ` for ${cup.clan.name}`}</p>}
          </div>
        </header>
      )}
      <ErrorLine>{error}</ErrorLine>

      {cup.status === "open" && <Lobby cup={cup} act={act} busy={busy} />}
      {cup.status === "cancelled" && <p className="mt-8 text-center text-body text-text-secondary">{cup.edition ? "Fewer than three players had a ticket, so this cup was called off. All gems went back, and the jersey stays yours." : "This cup was called off."}</p>}
      {cup.status === "done" && (
        <section className="mt-8 text-center">
          {cup.winner ? (
            <>
              {!cup.edition && <TrophyArt id="clan-cup" won className="mx-auto block w-[190px]" />}
              <p className="mt-4 text-heading font-semibold">{cup.winner === cup.me ? "You won the cup" : <><PlayerName name={cup.winner} /> won the cup</>}</p>
              {cup.winner === cup.me && <Link href="/trophies" className={`${lineButton} mx-auto mt-4 max-w-[240px]`}>See it in your cabinet</Link>}
            </>
          ) : (
            <p className="text-body text-text-secondary">Nobody won this one.</p>
          )}
        </section>
      )}
      {cup.status === "live" && <Now cup={cup} act={act} busy={busy} />}
      {(cup.status === "live" || cup.status === "done") && (rules.format === "knockout" ? <Bracket cup={cup} /> : cup.edition ? <PublicTable cup={cup} /> : <Table cup={cup} />)}
      {(cup.status === "live" || cup.status === "done") && <Past cup={cup} />}
    </div>
  );
}

/** A clan cup before the draw. */
function Lobby({ cup, act, busy }: { cup: CupData; act: Act; busy: boolean }) {
  const hosting = cup.host === cup.me;
  const missing = MIN_PLAYERS - cup.players.length;
  return (
    <>
      {!cup.joined && (
        <section className="mt-6">
          <button type="button" disabled={busy} onClick={() => void act(() => joinClanCup(cup.id, true))} className={solidButton}>Join free</button>
          <p className="mt-2 text-center text-caption text-text-secondary">{cup.host ?? "A member"} has paid for the whole clan.</p>
        </section>
      )}
      <section className="mt-7">
        <SectionLabel>{`In the cup: ${cup.players.length}`}</SectionLabel>
        <ul className="divide-y divide-hairline">
          {cup.players.map((p) => (
            <li key={p.name} className="flex min-h-13 items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-body font-semibold"><PlayerName name={p.name} /></span>
              {p.name === cup.host && <span className="text-caption text-text-secondary">Host</span>}
            </li>
          ))}
        </ul>
      </section>
      {hosting && (
        <>
          <button type="button" disabled={busy || missing > 0} onClick={() => void act(() => startCup(cup.id))} className={`${solidButton} mt-8`}>
            {missing > 0 ? `${missing} more ${missing === 1 ? "player" : "players"} needed` : "Start the cup"}
          </button>
          <p className="mt-2 text-center text-caption text-text-secondary">The draw happens when you start. Nobody can join after that.</p>
          <ConfirmButton label="Call it off" confirm={`Tap again to call it off and get ${cup.price} gems back`} onConfirm={() => void act(() => cancelCup(cup.id))} className="mt-4 h-11 w-full text-caption font-semibold text-text-secondary" />
        </>
      )}
      {!hosting && cup.joined && (
        <>
          <p className="mt-7 text-center text-body text-text-secondary">You&apos;re in. The cup starts when {cup.host ?? "the host"} says so.</p>
          <ConfirmButton label="Leave the cup" confirm="Tap again to leave" onConfirm={() => void act(() => joinClanCup(cup.id, false))} className="mt-3 h-11 w-full text-caption font-semibold text-text-secondary" />
        </>
      )}
    </>
  );
}

const tieOf = (cup: CupData, round: number): CupTie | undefined => cup.ties.find((t) => t.round === round && (t.a === cup.me || t.b === cup.me));

/** The round being played: pick, wait or follow. */
function Now({ cup, act, busy }: { cup: CupData; act: Act; busy: boolean }) {
  const round = cup.rounds.find((r) => r.round === cup.round);
  const tie = tieOf(cup, cup.round);
  const knockout = cup.rules.format === "knockout";
  const playing = cup.joined && (!knockout || (!!tie && !tie.bye));
  const other = tie && !tie.bye ? (tie.a === cup.me ? tie.b : tie.a) : null;
  const [open] = useState(() => Date.now());
  if (!round) return <p className="mt-8 text-body text-text-secondary">The next round opens as soon as its matches are known.</p>;
  const started = round.firstKickoff !== null && round.firstKickoff <= open;
  return (
    <section className="mt-7">
      <h2 className="text-title font-semibold">{roundName(cup.rules.format, cup.round, cup.rules.rounds)}</h2>
      <p className="mt-0.5 text-body text-text-secondary">
        {knockout ? (playing ? <>You against {other ? <PlayerName name={other} /> : "nobody, so you go through"}</> : tie?.bye ? "You got a free place in the next round." : cup.joined ? "You're out, but you can still follow the cup." : "You can follow the cup here.") : cup.edition ? (cup.joined ? "Pick every match. Most correct picks over all rounds wins." : started ? "Entry has closed." : <Link href="/cups" className="font-semibold text-text underline underline-offset-2">Get your ticket first</Link>) : `${round.ready.length} of ${cup.players.length} have picked`}
      </p>
      {playing && !started ? <Picks key={round.round} cup={cup} round={round} act={act} busy={busy} /> : cup.edition && !cup.joined ? null : <Board cup={cup} round={round} names={playing && knockout ? [cup.me, ...(other ? [other] : [])] : Object.keys(round.picks)} />}
    </section>
  );
}

function Picks({ cup, round, act, busy }: { cup: CupData; round: CupRound; act: Act; busy: boolean }) {
  const saved = round.picks[cup.me];
  const [picks, setPicks] = useState<Record<string, DuelPick>>(saved?.picks ?? {});
  const [goals, setGoals] = useState(saved?.goals ?? Math.round(round.matches.length * 2.7));
  const [changed, setChanged] = useState(false);
  const count = Object.keys(picks).length;
  const ready = count === round.matches.length;
  return (
    <>
      <ul className="mt-2 divide-y divide-hairline">
        {round.matches.map((m) => (
          <li key={m.id} className="py-3">
            <div className="mb-2 flex items-baseline justify-between gap-3 text-caption">
              <span className="truncate font-medium">{m.home} – {m.away}</span>
              <span className="shrink-0 text-text-secondary"><LocalTime ms={m.kickoff} format="dayTime" /></span>
            </div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`${m.home} against ${m.away}`}>
              {(["1", "X", "2"] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={picks[m.id] === p} onClick={() => { setPicks((x) => ({ ...x, [m.id]: p })); setChanged(true); }} className={`pressable h-11 rounded-[var(--radius-sm)] text-caption font-semibold ${picks[m.id] === p ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
                  {p === "1" ? m.homeCode : p === "2" ? m.awayCode : "Draw"}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3 border-t border-hairline py-4">
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold">Goals in all {round.matches.length} matches</span>
          <span className="block text-caption text-text-secondary">Decides it if you have the same number right.</span>
        </span>
        <Step label="One goal less" sign="−" off={goals <= 0} onClick={() => { setGoals((g) => g - 1); setChanged(true); }} />
        <span className="tabular w-8 text-center text-title font-semibold" aria-live="polite">{goals}</span>
        <Step label="One goal more" sign="+" off={goals >= MAX_GOALS} onClick={() => { setGoals((g) => g + 1); setChanged(true); }} />
      </div>
      <button type="button" disabled={!ready || busy || (!!saved && !changed)} onClick={async () => { if (await act(() => saveCupPicks(cup.id, round.round, picks, goals))) setChanged(false); }} className={solidButton}>
        {busy ? "One moment…" : !ready ? `Pick all matches (${count}/${round.matches.length})` : saved && !changed ? "Picks saved" : saved ? "Save changes" : "Save picks"}
      </button>
      <p className="mt-2 text-center text-caption text-text-secondary">You can change them until <LocalTime ms={round.firstKickoff!} format="dayTime" />. {!cup.edition && "Then everybody sees all picks."}</p>
    </>
  );
}

function Step({ label, sign, off, onClick }: { label: string; sign: string; off: boolean; onClick: () => void }) {
  return <button type="button" aria-label={label} disabled={off} onClick={onClick} className="pressable grid h-11 w-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-title disabled:opacity-40">{sign}</button>;
}

/** Everybody's picks in a round, one column for each player. */
function Board({ cup, round, names }: { cup: CupData; round: CupRound; names: string[] }) {
  const shown = [...names].sort((a, b) => Number(b === cup.me) - Number(a === cup.me) || (round.picks[b]?.score ?? -1) - (round.picks[a]?.score ?? -1));
  if (!shown.length) return <p className="mt-3 text-caption text-text-secondary">{round.firstKickoff && !round.done ? <>Picks show at <LocalTime ms={round.firstKickoff} format="dayTime" />.</> : "Nobody picked in this round."}</p>;
  return (
    <div className="no-scrollbar -mx-5 mt-3 overflow-x-auto px-5">
      <table className="tabular w-full text-caption">
        <thead>
          <tr className="text-left text-text-secondary">
            <th className="py-2 pr-3 font-medium">Match</th>
            {shown.map((n) => <th key={n} className="max-w-24 truncate px-1.5 py-2 text-center font-semibold text-text">{n === cup.me ? "You" : <PlayerName name={n} />}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline border-y border-hairline">
          {round.matches.map((m) => (
            <tr key={m.id}>
              <td className="py-2 pr-3 whitespace-nowrap">{m.homeCode} – {m.awayCode}</td>
              {shown.map((n) => {
                const p = round.picks[n]?.picks[m.id];
                const tone = !p || !m.result ? "border-hairline-strong text-text-secondary" : p === m.result ? "border-win text-win" : "border-loss text-loss";
                return (
                  <td key={n} className="px-1.5 py-2 text-center">
                    <span className={`inline-grid h-7 min-w-12 place-items-center rounded-full border px-2 text-micro font-semibold ${tone}`}>{!p ? "–" : p === "1" ? m.homeCode : p === "2" ? m.awayCode : "X"}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="py-2 pr-3 text-text-secondary">Goals guess</td>
            {shown.map((n) => <td key={n} className="px-1.5 py-2 text-center text-text-secondary">{round.picks[n]?.goals ?? "–"}</td>)}
          </tr>
          <tr className="text-body font-bold">
            <td className="pr-3">Correct</td>
            {shown.map((n) => <td key={n} className="px-1.5 text-center">{round.picks[n]?.score ?? 0}</td>)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Bracket({ cup }: { cup: CupData }) {
  const { rounds } = cup.rules;
  // Ties in rounds that haven't been drawn yet stand open, so the way to the final is always visible.
  const columns = Array.from({ length: rounds }, (_, i) => {
    const drawn = cup.ties.filter((t) => t.round === i + 1);
    return drawn.length ? drawn : Array.from({ length: 2 ** (rounds - i - 1) }, () => null);
  });
  const score = (t: CupTie, name: string | null) => {
    const r = cup.rounds.find((x) => x.round === t.round);
    return !name || t.bye || !r?.done ? "" : String(r.picks[name]?.score ?? 0);
  };
  return (
    <section className="mt-9">
      <h2 className="text-title font-semibold">The way to the final</h2>
      <p className="text-caption text-text-secondary">Same number right? The closer goals guess goes through, then whoever picked first.</p>
      <div className="no-scrollbar -mx-5 mt-3 flex gap-4 overflow-x-auto px-5 pb-1">
        {columns.map((ties, i) => (
          <div key={i} className="flex w-[148px] shrink-0 flex-col">
            <p className="mb-2 text-caption font-semibold text-text-secondary">{roundName("knockout", i + 1, rounds)}</p>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {ties.map((t, k) => (
                <div key={k} className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-sm)] border border-hairline-strong text-caption">
                  {[t?.a ?? null, t?.b ?? null].map((n, side) => (
                    <p key={side} className={`flex h-9 items-center justify-between gap-2 px-3 ${n && t?.winner === n ? "font-bold" : t?.winner ? "text-text-tertiary" : ""} ${n === cup.me ? "bg-surface-raised" : ""}`}>
                      <span className="truncate">{n ? <PlayerName name={n} /> : <span className="text-text-tertiary">{t?.bye ? "Free place" : "Open"}</span>}</span>
                      <span className="tabular">{t ? score(t, n) : ""}</span>
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Table({ cup }: { cup: CupData }) {
  const done = cup.rounds.filter((r) => r.done);
  const rows = cup.players
    .map((p) => ({ id: p.name, seed: p.seed, score: done.reduce((n, r) => n + (r.picks[p.name]?.score ?? 0), 0), off: done.reduce((n, r) => n + (r.picks[p.name]?.off ?? 20), 0) }))
    .sort(byRank);
  return (
    <section className="mt-9">
      <h2 className="text-title font-semibold">Table</h2>
      <p className="text-caption text-text-secondary">{done.length ? `After ${done.length} of ${cup.rules.rounds} rounds. The closer goals guesses break a tie.` : "Points come in once the first round is over."}</p>
      <ol className="mt-2 divide-y divide-hairline">
        {rows.map((r, i) => (
          <li key={r.id} className={`tabular flex h-12 items-center gap-3 text-body ${r.id === cup.me ? "font-bold" : ""}`}>
            <span className="w-6 text-text-secondary">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate"><PlayerName name={r.id} /></span>
            <span>{r.score}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PublicTable({ cup }: { cup: CupData }) {
  const done = cup.rounds.filter((r) => r.done).length;
  return (
    <section className="mt-9">
      <h2 className="text-title font-semibold">Table</h2>
      <p className="text-caption text-text-secondary">{done ? `After ${done} of ${cup.rules.rounds} rounds. The closer goals guesses break a tie, then the lower ticket number.` : `${publicCup(cup.edition)?.about ?? ""} Points come in once the first round is over.`}</p>
      {done > 0 && (
        <ol className="mt-2 divide-y divide-hairline">
          {cup.table.map((r) => (
            <li key={r.name} className={`tabular flex h-12 items-center gap-3 text-body ${r.name === cup.me ? "font-bold" : ""}`}>
              <span className="w-9 text-text-secondary">{r.place}</span>
              <span className="min-w-0 flex-1 truncate"><PlayerName name={r.name} /></span>
              <span>{r.score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Rounds that are over. */
function Past({ cup }: { cup: CupData }) {
  const [open, setOpen] = useState<number | null>(null);
  const done = cup.rounds.filter((r) => r.done);
  if (!done.length || (cup.edition && !cup.joined)) return null;
  return (
    <section className="mt-9">
      <h2 className="text-title font-semibold">Played rounds</h2>
      <ul className="divide-y divide-hairline">
        {done.map((r) => (
          <li key={r.round}>
            <button type="button" aria-expanded={open === r.round} onClick={() => setOpen(open === r.round ? null : r.round)} className="flex h-13 w-full items-center justify-between text-body font-semibold">
              {roundName(cup.rules.format, r.round, cup.rules.rounds)}
              <Icon name="chevronRight" size={18} className={`text-text-tertiary transition-transform ${open === r.round ? "rotate-90" : ""}`} />
            </button>
            {open === r.round && <div className="pb-4"><Board cup={cup} round={r} names={Object.keys(r.picks)} /></div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
