"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cancelPot, joinPot, loadPots, startPot, type MatchFace, type Pot, type PotsView } from "@/app/actions/clan-play";
import { Kit } from "@/components/Kit";
import { LocalTime } from "@/components/LocalTime";
import { potShare } from "@/lib/clans/pot";
import { POT_STAKES, type Outcome } from "@/lib/clans/rules";
import { coins } from "@/lib/format";
import { useStore } from "@/state/store";
import { Sheet } from "./Sheet";
import { ConfirmButton, ErrorLine, lineButton, SectionLabel, smallLine, solidButton } from "./ui";

const FAILED = { ok: false as const, error: "Something went wrong. Your coins are safe; try again." };
const pickName = (m: MatchFace, p: Outcome) => (p === "1" ? m.home.name : p === "2" ? m.away.name : "Draw");
const total = (p: Pot) => p.entries.reduce((n, e) => n + e.stake, 0);

export function ClanPot({ clanId }: { clanId: string }) {
  const { refresh } = useStore();
  const [view, setView] = useState<PotsView | null>(null);
  const [failed, setFailed] = useState(false);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    try {
      setView(await loadPots(clanId));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [clanId]);
  const changed = async () => {
    await load();
    void refresh();
  };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    void load();
  }, [load]);

  if (!view)
    return failed ? (
      <div className="py-12 text-center"><p>The clan pot couldn&apos;t be loaded.</p><button type="button" onClick={load} className={`${smallLine} mt-3`}>Try again</button></div>
    ) : (
      <div className="h-60" />
    );

  return (
    <div className="space-y-8 pt-5">
      {view.open ? (
        <OpenPot key={view.open.id} pot={view.open} canJoin={view.canJoin} onChange={changed} />
      ) : (
        <section className="py-4 text-center">
          <p className="text-title font-semibold">One big bet inside your clan</p>
          <p className="mx-auto mt-1 max-w-[340px] text-caption text-text-secondary">
            Everyone picks a result and stakes coins. The winners split the whole pot by stake. If nobody is right, everyone gets their coins back.
          </p>
          {view.canStart ? (
            <button type="button" onClick={() => setStarting(true)} className={`${solidButton} mt-5`}>Start a clan pot</button>
          ) : (
            <ClubNote />
          )}
        </section>
      )}

      {view.past.length > 0 && (
        <section>
          <SectionLabel>Earlier pots</SectionLabel>
          <ul className="divide-y divide-hairline">
            {view.past.map((p) => {
              const mine = p.entries.find((e) => e.me);
              const winners = p.entries.filter((e) => p.status === "settled" && e.payout);
              return (
                <li key={p.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-body font-medium">{p.match.home.code} – {p.match.away.code}{p.outcome && `, ${pickName(p.match, p.outcome)}`}</span>
                    {mine && (
                      <span className={`tabular shrink-0 text-body font-semibold ${(mine.payout ?? 0) > mine.stake ? "text-win" : (mine.payout ?? 0) < mine.stake ? "text-loss" : ""}`}>
                        {(mine.payout ?? 0) >= mine.stake ? "+" : "−"}{coins(Math.abs((mine.payout ?? 0) - mine.stake))}
                      </span>
                    )}
                  </div>
                  <p className="text-caption text-text-secondary">
                    {p.status === "refunded" ? "Everyone got their coins back" : `${winners.map((w) => w.username).join(", ")} ${winners.length === 1 ? "won" : "split"} ${coins(total(p))}`}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {starting && <StartSheet clanId={clanId} matches={view.matches} onClose={() => setStarting(false)} onStarted={async () => { setStarting(false); await changed(); }} />}
    </div>
  );
}

function ClubNote() {
  return (
    <p className="mt-5 text-caption text-text-secondary">
      Clan pots are part of Futero Club. <Link href="/profile" className="font-semibold text-text underline underline-offset-2">See your profile</Link>
    </p>
  );
}

function OpenPot({ pot, canJoin, onChange }: { pot: Pot; canJoin: boolean; onChange: () => Promise<void> }) {
  const { match: m } = pot;
  const [now] = useState(() => Date.now());
  const [pick, setPick] = useState<Outcome | null>(null);
  const [stake, setStake] = useState(pot.minStake);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = pot.entries.find((e) => e.me);
  const started = m.kickoff <= now;
  const joining = !mine && !started && canJoin;
  const all = pick && !mine ? [...pot.entries, { pick, stake }] : pot.entries;
  const stakes = POT_STAKES.filter((s) => s >= pot.minStake);

  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    const r = await action().catch(() => FAILED);
    if (!r.ok) setError(r.error ?? null);
    await onChange();
    setBusy(false);
  };

  return (
    <section>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
        <Team side={m.home} />
        <div>
          <p className="tabular font-display text-display font-bold">{coins(total(pot))}</p>
          <p className="text-caption text-text-secondary">coins in the pot</p>
        </div>
        <Team side={m.away} />
      </div>
      <p className="mt-3 text-center text-caption text-text-secondary">
        {started ? "Being played now" : <>Closes <LocalTime ms={m.kickoff} format="dayTime" /></>}
      </p>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {(["1", "X", "2"] as const).map((o) => {
          const backers = pot.entries.filter((e) => e.pick === o);
          const chosen = pick === o || mine?.pick === o;
          return (
            <button
              key={o}
              type="button"
              disabled={!joining}
              aria-pressed={chosen}
              onClick={() => { setPick(o); setError(null); }}
              className={`pressable rounded-[var(--radius-md)] border px-2 py-3 text-center ${chosen ? "border-text bg-accent text-on-accent" : "border-hairline-strong"}`}
            >
              <span className="block truncate text-body font-semibold">{o === "X" ? "Draw" : o === "1" ? m.home.code : m.away.code}</span>
              <span className={`tabular block text-micro ${chosen ? "text-bg/70" : "text-text-secondary"}`}>{coins(backers.reduce((n, e) => n + e.stake, 0))} from {backers.length}</span>
            </button>
          );
        })}
      </div>

      {joining && (
        <>
          <p className="mt-5 mb-2 text-caption font-medium text-text-secondary">Your stake</p>
          <StakeRow stakes={stakes} value={stake} onPick={setStake} />
          <button type="button" disabled={!pick || busy} onClick={() => run(() => joinPot(pot.id, pick!, stake))} className={`${solidButton} mt-4`}>
            {pick ? `Join with ${coins(stake)} on ${pickName(m, pick)}` : "Pick a result to join"}
          </button>
          {pick && <p className="mt-2 text-center text-micro text-text-tertiary">You&apos;d get {coins(potShare(all, pick, stake))} with the pot as it is now. It changes as others join.</p>}
        </>
      )}
      {mine && <p className="mt-4 text-center text-body">You&apos;re in with {coins(mine.stake)} on {pickName(m, mine.pick)}. Right now that pays <b className="tabular">{coins(potShare(pot.entries, mine.pick, mine.stake))}</b>.</p>}
      {!mine && !started && !canJoin && <div className="text-center"><ClubNote /></div>}
      <ErrorLine>{error}</ErrorLine>

      <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
        {pot.entries.map((e) => (
          <li key={e.username} className="flex items-center gap-3 py-2.5 text-body">
            <span className={`min-w-0 flex-1 truncate ${e.me ? "font-semibold" : ""}`}>{e.username}</span>
            <span className="text-caption text-text-secondary">{pickName(m, e.pick)}</span>
            <span className="tabular w-14 text-right font-semibold">{coins(e.stake)}</span>
          </li>
        ))}
      </ul>
      {pot.canCancel && <ConfirmButton label="Call off this pot" confirm="Give everyone their coins back? Tap again" onConfirm={() => run(() => cancelPot(pot.id))} className={`${lineButton} mt-4`} />}
    </section>
  );
}

function Team({ side }: { side: MatchFace["home"] }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1.5">
      <Kit club={side} size={48} />
      <span className="w-full truncate text-caption font-semibold">{side.name}</span>
    </span>
  );
}

function StakeRow({ stakes, value, onPick }: { stakes: readonly number[]; value: number; onPick: (n: number) => void }) {
  return (
    <div className="flex gap-2">
      {stakes.map((s) => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onPick(s)} className={`pressable tabular h-10 flex-1 rounded-full text-caption font-semibold ${value === s ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
          {coins(s)}
        </button>
      ))}
    </div>
  );
}

function StartSheet({ clanId, matches, onClose, onStarted }: { clanId: string; matches: MatchFace[]; onClose: () => void; onStarted: () => Promise<void> }) {
  const [match, setMatch] = useState<MatchFace | null>(null);
  const [pick, setPick] = useState<Outcome | null>(null);
  const [stake, setStake] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Sheet title="Start a clan pot" onClose={onClose}>
      {!match ? (
        <ul className="mt-3 divide-y divide-hairline">
          {matches.length === 0 && <li className="py-8 text-center text-caption text-text-secondary">No big matches in the next days.</li>}
          {matches.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setMatch(m)} className="pressable flex w-full items-center gap-3 py-3 text-left">
                <Kit club={m.home} size={20} />
                <span className="min-w-0 flex-1 truncate text-body font-medium">{m.home.name} – {m.away.name}</span>
                <span className="shrink-0 text-caption text-text-secondary"><LocalTime ms={m.kickoff} format="dayTime" /></span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2">
          <button type="button" onClick={() => { setMatch(null); setPick(null); }} className="text-caption font-medium text-text-secondary underline underline-offset-2">Change match</button>
          <p className="mt-4 mb-2 text-caption font-medium text-text-secondary">Your pick</p>
          <div className="grid gap-2">
            {(["1", "X", "2"] as const).map((o) => (
              <button key={o} type="button" aria-pressed={pick === o} onClick={() => { setPick(o); setError(null); }} className={`pressable h-12 truncate rounded-[var(--radius-md)] border px-4 text-body font-semibold ${pick === o ? "border-text bg-accent text-on-accent" : "border-hairline-strong"}`}>
                {pickName(match, o)}
              </button>
            ))}
          </div>
          <p className="mt-4 mb-2 text-caption font-medium text-text-secondary">Your stake, and the least others have to stake</p>
          <StakeRow stakes={POT_STAKES} value={stake} onPick={setStake} />
          <ErrorLine>{error}</ErrorLine>
          <button
            type="button"
            disabled={!pick || busy}
            onClick={async () => {
              setBusy(true);
              const r = await startPot(clanId, match.id, pick!, stake, stake).catch(() => FAILED);
              setBusy(false);
              if (!r.ok) return setError(r.error);
              await onStarted();
            }}
            className={`${solidButton} mt-5`}
          >
            Start with {coins(stake)} coins
          </button>
        </div>
      )}
    </Sheet>
  );
}
