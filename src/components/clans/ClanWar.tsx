"use client";

import { useCallback, useEffect, useState } from "react";
import { enterWar, loadWar, saveWarPicks, type WarMatch, type WarSide, type WarView } from "@/app/actions/clan-play";
import { LocalTime } from "@/components/LocalTime";
import type { Outcome } from "@/lib/clans/rules";
import { DUEL_BONUS, outcomeOf, pickValue, SCORE_BONUS, WAR_PICKS } from "@/lib/clans/war";
import { Kit } from "@/components/Kit";
import { Crest } from "./Crest";
import { ErrorLine, SectionLabel, smallLine, solidButton } from "./ui";

interface Draft {
  pick: Outcome;
  home: number | null;
  away: number | null;
}
type Drafts = Record<string, Draft>;

const draftsOf = (v: WarView | null): Drafts =>
  Object.fromEntries((v?.matches ?? []).flatMap((m) => (m.mine ? [[m.id, { pick: m.mine.pick, home: m.mine.home, away: m.mine.away }]] : [])));

export function ClanWar({ clanId }: { clanId: string }) {
  const [view, setView] = useState<WarView | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [dirty, setDirty] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    try {
      const v = await loadWar(clanId);
      setView(v);
      setDrafts(draftsOf(v));
      setDirty(false);
      setNow(Date.now());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [clanId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    void load();
  }, [load]);

  if (!view)
    return failed ? (
      <div className="py-12 text-center"><p>The Clan War couldn&apos;t be loaded.</p><button type="button" onClick={load} className={`${smallLine} mt-3`}>Try again</button></div>
    ) : (
      <div className="h-60" />
    );
  if (!view.week) return <p className="py-16 text-center text-body text-text-secondary">The next Clan War opens when the new matches are out.</p>;

  const count = Object.keys(drafts).length;
  const change = (m: WarMatch, d: Draft | null) => {
    if (d && !drafts[m.id] && count >= WAR_PICKS) return setError(`You have ${WAR_PICKS} picks. Tap one again to remove it.`);
    setError(null);
    setDirty(true);
    setDrafts((all) => {
      const next = { ...all };
      if (d) next[m.id] = d;
      else delete next[m.id];
      return next;
    });
  };
  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    const r = await action().catch(() => ({ ok: false, error: "Something went wrong. Try again." }));
    setBusy(false);
    if (!r.ok) return setError(r.error ?? null);
    setError(null);
    await load();
  };
  const open = view.matches.some((m) => m.kickoff > now);

  return (
    <div className="space-y-8 pt-5">
      <section>
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 text-center">
          <SideFace side={view.us} />
          <div className="pt-3">
            {view.score ? (
              <p className="tabular font-display text-display font-bold">{view.score.us} – {view.score.them}</p>
            ) : (
              <p className="font-display text-heading font-bold text-text-tertiary">vs</p>
            )}
          </div>
          {view.them ? <SideFace side={view.them} /> : <div className="flex flex-col items-center gap-2"><span className="h-16 w-16 rounded-full border border-dashed border-hairline-strong" /><span className="text-caption text-text-secondary">{view.state === "searching" ? "Looking for a clan" : "No opponent"}</span></div>}
        </div>
        <p className="mt-4 text-center text-caption text-text-secondary">
          {view.state === "not_entered" && (view.canEnter ? "Enter to be paired with a clan of similar strength." : view.lockAt > now ? "A leader has to enter the clan for this war." : "Your clan sat this war out. The next one opens on Monday.")}
          {view.state === "searching" && <>If no clan turns up before <LocalTime ms={view.lockAt} format="dayTime" />, you play the Futero House, which backs the favourites.</>}
          {view.state === "matched" && <>Starts <LocalTime ms={view.lockAt} format="dayTime" />. Line-ups are fixed then.</>}
          {view.state === "running" && "Being played this weekend."}
          {view.state === "finished" && view.score && (view.score.us > view.score.them ? "You won this war." : view.score.us < view.score.them ? "You lost this war." : "This war ended level.")}
        </p>
        {view.canEnter && <button type="button" disabled={busy} onClick={() => run(() => enterWar(clanId))} className={`${solidButton} mt-4`}>Enter this week&apos;s war</button>}
      </section>

      {view.duels.length > 0 && (
        <section>
          <SectionLabel>Duels</SectionLabel>
          <ul className="divide-y divide-hairline">
            {view.duels.map((d, i) => (
              <li key={i} className={`grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5 text-body ${d.mine ? "font-semibold" : ""}`}>
                <span className={`truncate ${d.winner === "them" ? "text-text-tertiary" : ""}`}>{d.us}</span>
                <span className="tabular text-caption font-semibold">{d.usPoints} – {d.themPoints}</span>
                <span className={`truncate text-right ${d.winner === "us" ? "text-text-tertiary" : ""}`}>{d.them}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-micro text-text-tertiary">Starters meet by line-up place. Every duel won adds {DUEL_BONUS} points.</p>
        </section>
      )}

      <section>
        <div className="flex items-baseline justify-between">
          <SectionLabel>Your war picks</SectionLabel>
          <span className="tabular text-caption text-text-secondary">{view.score || view.myPoints > 0 ? `${view.myPoints} points` : `${count} of ${WAR_PICKS}`}</span>
        </div>
        <p className="text-caption text-text-secondary">Free to play. Pick {WAR_PICKS} matches; unlikely results score more. {view.ready} of {view.members} members are ready.</p>
        <ul className="mt-2 divide-y divide-hairline">
          {view.matches.map((m) => <MatchPick key={m.id} m={m} draft={drafts[m.id] ?? null} open={m.kickoff > now} onChange={(d) => change(m, d)} />)}
        </ul>
        <ErrorLine>{error}</ErrorLine>
        {open && dirty && (
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-5 border-t border-hairline bg-bg/95 px-5 py-3 backdrop-blur-xl">
            <button type="button" disabled={busy} onClick={() => run(() => saveWarPicks(clanId, Object.entries(drafts).map(([fixture, d]) => ({ fixture, ...d }))))} className={solidButton}>
              Save {count} of {WAR_PICKS} picks
            </button>
          </div>
        )}
        <p className="mt-3 text-micro text-text-tertiary">Make all {WAR_PICKS} picks and you earn 50 coins, or 100 if your clan wins, on the bench too. One reward a week.</p>
      </section>

      {view.history.length > 0 && (
        <section>
          <SectionLabel>Earlier wars</SectionLabel>
          <ul className="divide-y divide-hairline">
            {view.history.map((h) => (
              <li key={h.week} className="flex items-center justify-between gap-3 py-3 text-body">
                <span className="truncate">{h.them}</span>
                <span className={`tabular font-semibold ${h.us > h.score ? "text-win" : h.us < h.score ? "text-loss" : ""}`}>{h.us} – {h.score}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SideFace({ side }: { side: WarSide }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <Crest look={side} size={64} />
      <span className="line-clamp-2 w-full text-body font-semibold">{side.name}</span>
    </div>
  );
}

function MatchPick({ m, draft, open, onChange }: { m: WarMatch; draft: Draft | null; open: boolean; onChange: (d: Draft | null) => void }) {
  const backers = m.clanPicks["1"] + m.clanPicks.X + m.clanPicks["2"];
  const setScore = (home: number | null, away: number | null) => {
    if (home === null || away === null) return onChange({ pick: draft!.pick, home: null, away: null });
    // An exact score decides the result too, so the two can never disagree.
    onChange({ pick: outcomeOf(home, away), home, away });
  };
  return (
    <li className="py-4">
      <div className="flex items-center gap-2 text-body font-medium">
        <Kit club={m.home} size={20} />
        <span className="min-w-0 flex-1 truncate">{m.home.name} – {m.away.name}</span>
        <Kit club={m.away} size={20} />
        <span className="tabular shrink-0 text-caption text-text-secondary">{m.result ? <b className="text-text">{m.result.home}–{m.result.away}</b> : <LocalTime ms={m.kickoff} format="dayTime" />}</span>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {(["1", "X", "2"] as const).map((o) => {
          const on = draft?.pick === o;
          const right = on && m.result?.outcome === o;
          return (
            <button
              key={o}
              type="button"
              disabled={!open}
              aria-pressed={on}
              onClick={() => onChange(on ? null : { pick: o, home: null, away: null })}
              className={`pressable flex h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] border text-body font-semibold ${on ? (m.result ? (right ? "border-win text-win" : "border-loss text-loss") : "border-text bg-accent text-on-accent") : `border-hairline ${open ? "" : "text-text-tertiary"}`}`}
            >
              {o === "X" ? "Draw" : o === "1" ? m.home.code : m.away.code}
              <span className={`tabular text-micro ${on && !m.result ? "text-bg/70" : "text-text-tertiary"}`}>+{pickValue(m.odds[o])}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex min-h-8 items-center justify-between gap-3 text-micro text-text-tertiary">
        <span>{backers > 0 && clanBacking(m, backers)}</span>
        {draft && open && <ScoreGuess draft={draft} onSet={setScore} />}
        {m.mine && m.mine.points !== null && <span className="tabular font-semibold text-text">+{m.mine.points}</span>}
      </div>
    </li>
  );
}

/** For example: "72% of your clan backs Arsenal". */
function clanBacking(m: WarMatch, backers: number): string {
  const top = (["1", "2", "X"] as const).reduce((a, b) => (m.clanPicks[b] > m.clanPicks[a] ? b : a));
  const share = Math.round((100 * m.clanPicks[top]) / backers);
  return `${share}% of clan picks: ${top === "X" ? "draw" : top === "1" ? m.home.name : m.away.name}`;
}

function ScoreGuess({ draft, onSet }: { draft: Draft; onSet: (home: number | null, away: number | null) => void }) {
  const on = draft.home !== null && draft.away !== null;
  if (!on) {
    const start: Record<Outcome, [number, number]> = { "1": [1, 0], X: [1, 1], "2": [0, 1] };
    return (
      <button type="button" onClick={() => onSet(...start[draft.pick])} className="pressable py-1.5 text-caption font-medium text-text-secondary underline underline-offset-2">
        Exact score, +{SCORE_BONUS}
      </button>
    );
  }
  const box = "h-8 rounded-[var(--radius-sm)] border border-hairline-strong bg-surface px-1.5 text-caption font-semibold text-text";
  const goals = Array.from({ length: 10 }, (_, i) => <option key={i}>{i}</option>);
  return (
    <span className="flex items-center gap-1.5">
      <select aria-label="Home goals" className={box} value={draft.home!} onChange={(e) => onSet(Number(e.target.value), draft.away)}>{goals}</select>
      <select aria-label="Away goals" className={box} value={draft.away!} onChange={(e) => onSet(draft.home, Number(e.target.value))}>{goals}</select>
      <button type="button" aria-label="Remove exact score" onClick={() => onSet(null, null)} className="px-1.5 text-body">×</button>
    </span>
  );
}
