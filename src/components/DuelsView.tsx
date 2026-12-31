"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { enterDuel, loadDuels, type DuelError, type DuelsData, type DuelView } from "@/app/actions/duels";
import { leagueFor, TROPHIES, type DuelPick } from "@/lib/duels/duels";
import { useStore } from "@/state/store";
import { PlayerName } from "./gems/Player";
import { Icon } from "./icons";
import { LocalTime } from "./LocalTime";

const ERRORS: Record<DuelError, string> = {
  not_signed_in: "Sign in to play Ranked Duels.",
  slate_changed: "The matches just changed. Pick again.",
  kicked_off: "A match has already started. Pick again.",
  too_many: "You can have 3 duels open at once.",
  already_entered: "You've already entered with these matches.",
  server_error: "Something went wrong. Try again.",
};

export function DuelsView() {
  const { mode } = useStore();
  const [data, setData] = useState<DuelsData | null>(null);
  const [picks, setPicks] = useState<Record<string, DuelPick>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  const load = useCallback(() => loadDuels().then(setData).catch(() => {}), []);
  useEffect(() => {
    if (mode !== "account") return;
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 20_000);
    return () => clearInterval(t);
  }, [mode, load]);

  if (mode === "practice")
    return (
      <div className="mx-auto max-w-[560px] px-5 py-14 text-center">
        <Icon name="swords" size={30} className="mx-auto text-text-secondary" />
        <p className="mt-3 text-title font-semibold">Ranked Duels</p>
        <p className="mx-auto mt-1 max-w-[320px] text-caption text-text-secondary">Get matched with a player at your level. Pick five matches. Most correct picks wins trophies. Free, no coins at stake.</p>
        <Link href="/signup" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">Create account</Link>
      </div>
    );
  if (!data) return <div className="h-40" />;

  const league = leagueFor(data.rating);
  const pct = league.next ? Math.round(((data.rating - league.from) / (league.next.from - league.from)) * 100) : 100;
  const ready = data.slate.length === 5 && data.slate.every((m) => picks[m.id]);
  const active = data.duels.filter((d) => d.status === "waiting" || d.status === "live");
  const past = data.duels.filter((d) => d.status !== "waiting" && d.status !== "live").slice(0, 10);

  return (
    <div className="mx-auto max-w-[560px] px-5 pt-5">
      <section className="flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 border-gold text-gold">
          <Icon name="trophy" size={28} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-heading font-semibold">{league.name}</p>
          <p className="tabular text-caption text-text-secondary">
            {data.rating} trophies · {data.wins}W {data.losses}L {data.draws}D
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, pct)}%` }} />
          </div>
          {league.next && <p className="tabular mt-1 text-micro text-text-tertiary">{league.next.from - data.rating} to {league.next.name}</p>}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-title font-semibold">New duel</h2>
        <p className="mt-1 text-caption text-text-secondary">
          Win +{TROPHIES.win}, draw +{TROPHIES.draw}, loss {TROPHIES.loss}. Your opponent&apos;s picks show at the first kick-off.
        </p>
        {data.enteredSlate ? (
          <p className="mt-4 rounded-[var(--radius-sm)] border border-hairline px-4 py-3 text-caption text-text-secondary">You&apos;re in with these matches. A new set opens once the first one kicks off.</p>
        ) : (
          <form
            className="mt-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const r = await enterDuel(picks);
              setBusy(false);
              if (!r.ok) {
                setNote({ text: ERRORS[r.error], bad: true });
                if (r.error === "slate_changed" || r.error === "kicked_off") setPicks({});
              } else {
                setPicks({});
                setNote({ text: r.matched ? "Opponent found. Good luck!" : "Looking for an opponent at your level…" });
              }
              void load();
            }}
          >
            <ul className="divide-y divide-hairline">
              {data.slate.map((m) => (
                <li key={m.id} className="py-3">
                  <div className="mb-2 flex items-baseline justify-between text-caption">
                    <span className="truncate font-medium">{m.home} – {m.away}</span>
                    <span className="shrink-0 text-text-tertiary"><LocalTime ms={m.kickoff} format="dayTime" /></span>
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`${m.home} against ${m.away}`}>
                    {(["1", "X", "2"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={picks[m.id] === p}
                        onClick={() => setPicks((x) => ({ ...x, [m.id]: p }))}
                        className={`pressable h-10 rounded-[var(--radius-sm)] text-caption font-semibold ${picks[m.id] === p ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}
                      >
                        {p === "1" ? m.homeCode : p === "2" ? m.awayCode : "Draw"}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
            <button type="submit" disabled={!ready || busy} className="pressable mt-3 h-12 w-full rounded-full bg-accent text-body font-semibold text-on-accent disabled:opacity-40">
              {busy ? "Finding opponent…" : ready ? "Find opponent" : `Pick all 5 matches (${Object.keys(picks).length}/5)`}
            </button>
          </form>
        )}
        {note && <p className={`mt-3 text-caption ${note.bad ? "text-loss" : "text-text-secondary"}`} role="status">{note.text}</p>}
      </section>

      {active.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-title font-semibold">Your duels</h2>
          <div className="space-y-3">{active.map((d) => <DuelCard key={d.id} d={d} />)}</div>
        </section>
      )}
      {past.length > 0 && (
        <section className="mt-8 pb-6">
          <h2 className="mb-2 text-title font-semibold">Results</h2>
          <div className="space-y-3">{past.map((d) => <DuelCard key={d.id} d={d} />)}</div>
        </section>
      )}
    </div>
  );
}

function DuelCard({ d }: { d: DuelView }) {
  const [open, setOpen] = useState(d.status === "live");
  const label =
    d.status === "waiting" ? "Finding an opponent" :
    d.status === "void" ? "No opponent found" :
    d.status === "won" ? `Won +${TROPHIES.win}` : d.status === "lost" ? `Lost ${TROPHIES.loss}` : d.status === "draw" ? `Draw +${TROPHIES.draw}` : "Live";
  const tone = d.status === "won" ? "text-win" : d.status === "lost" ? "text-loss" : "text-text-secondary";
  return (
    <div className="rounded-[var(--radius-md)] border border-hairline p-4">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-left" aria-expanded={open}>
        <div className="min-w-0">
          <p className="truncate text-body font-semibold">{d.opponent ? <>vs <PlayerName name={d.opponent} /></> : "Ranked duel"}</p>
          <p className={`text-caption font-medium ${tone}`}>{label}</p>
        </div>
        {d.myScore !== null && d.theirScore !== null ? (
          <span className="tabular font-display text-heading font-bold">{d.myScore}–{d.theirScore}</span>
        ) : (
          <span className="text-caption text-text-tertiary"><LocalTime ms={d.firstKickoff} format="dayTime" /></span>
        )}
      </button>
      {open && (
        <ul className="mt-3 divide-y divide-hairline border-t border-hairline text-caption">
          {d.matches.map((m) => (
            <li key={m.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-2">
              <span className="truncate">{m.homeCode} – {m.awayCode}</span>
              <Pick p={m.mine} result={m.result} who="You" codes={[m.homeCode, m.awayCode]} />
              <Pick p={m.theirs} result={m.result} who="Them" codes={[m.homeCode, m.awayCode]} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Pick({ p, result, who, codes }: { p: DuelPick | null; result: DuelPick | null; who: string; codes: [string, string] }) {
  const text = p === null ? "?" : p === "1" ? codes[0] : p === "2" ? codes[1] : "X";
  const tone = !p || !result ? "border-hairline-strong text-text-secondary" : p === result ? "border-win text-win" : "border-loss text-loss";
  return (
    <span className={`tabular grid h-7 min-w-12 place-items-center rounded-full border px-2 text-micro font-semibold ${tone}`} aria-label={`${who}: ${text}`}>
      {text}
    </span>
  );
}
