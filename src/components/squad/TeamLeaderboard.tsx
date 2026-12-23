"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rivalSquad, teamLeaderboard, type TeamPeriod, type TeamRow, type TeamScope } from "@/app/actions/squad";
import { Jersey } from "@/components/card/Jersey";
import { PlayerName } from "@/components/gems/Player";
import { Icon } from "@/components/icons";
import { COLOURS } from "@/lib/card/shop";
import { flag } from "./Footballer";
import { Pitch } from "./Pitch";
import { Sheet } from "./Sheet";

type Board = Awaited<ReturnType<typeof teamLeaderboard>>;

function Kit({ row }: { row: TeamRow }) {
  const c = COLOURS.find((x) => x.id === row.colour) ?? COLOURS[0];
  return <Jersey main={c.main} trim={c.trim ?? "#c9ced6"} ink={c.ink} pattern={row.jersey} />;
}

/** Ranks teams by the points their eleven scored, not by coins. With `clanId`, only that clan's members, week by week. */
export function TeamLeaderboard({ clanId }: { clanId?: string }) {
  const [scope, setScope] = useState<TeamScope>(clanId ? "clan" : "world");
  const [period, setPeriod] = useState<TeamPeriod>(clanId ? "week" : "season");
  const [board, setBoard] = useState<Board | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<{ row: TeamRow; squad: NonNullable<Awaited<ReturnType<typeof rivalSquad>>> } | null>(null);

  useEffect(() => {
    let gone = false;
    teamLeaderboard(scope, period, clanId)
      .then((b) => {
        if (gone) return;
        setBoard(b);
        setFailed(false);
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [scope, period, clanId]);

  const pick = <T,>(set: (v: T) => void, v: T) => {
    setBoard(null);
    set(v);
  };

  async function show(row: TeamRow) {
    if (!board?.gameweek) return;
    const squad = await rivalSquad(row.userId, board.gameweek).catch(() => null);
    if (squad) setOpen({ row, squad });
  }

  const month = board ? new Date(board.month).toLocaleDateString("en-GB", { month: "long" }) : "";

  return (
    <div className={clanId ? "" : "mx-auto max-w-[560px] px-5 pt-4"}>
      {!clanId && <div role="tablist" className="grid grid-cols-3 rounded-full bg-surface p-1 text-caption font-semibold">
        {(["world", "country", "friends"] as const).map((t) => (
          <button key={t} role="tab" type="button" aria-selected={scope === t} onClick={() => scope !== t && pick(setScope, t)} className={`h-9 rounded-full capitalize transition-colors ${scope === t ? "bg-text text-bg" : "text-text-secondary"}`}>
            {t}
          </button>
        ))}
      </div>}
      <div className="mt-3 flex justify-center gap-5 text-caption font-semibold">
        {(clanId ? (["week", "season"] as const) : (["season", "week"] as const)).map((p) => (
          <button key={p} type="button" aria-pressed={period === p} onClick={() => period !== p && pick(setPeriod, p)} className={`h-9 border-b-2 ${period === p ? "border-text" : "border-transparent text-text-secondary"}`}>
            {p === "season" ? (month ? `${month} season` : "This season") : board?.gameweek ? `Gameweek ${board.gameweek}` : "This gameweek"}
          </button>
        ))}
      </div>

      {failed && <p className="py-14 text-center text-caption text-loss" role="alert">We couldn&apos;t load the table. Check your connection and try again.</p>}
      {!board && !failed && <div className="h-60" role="status" aria-label="Loading the table" />}

      {board && !failed && board.rows.length === 0 && (
        <div className="py-14 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold/40 text-gold">
            <Icon name="trophy" size={26} />
          </span>
          <p className="mt-4 text-title font-semibold">{board.needsCountry ? "Set your country" : "No team points yet"}</p>
          <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">
            {board.needsCountry ? "Choose your country on your profile to see where your team ranks at home." : "Points arrive when the first matches of the gameweek finish."}
          </p>
          <Link href={board.needsCountry ? "/profile" : board.signedIn ? "/team" : "/signup"} className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-text px-6 text-body font-semibold text-bg">
            {board.needsCountry ? "Go to profile" : board.signedIn ? "Go to your team" : "Create an account"}
          </Link>
        </div>
      )}

      {board && board.rows.length > 0 && (
        <ol className="mt-4 divide-y divide-hairline">
          {board.rows.map((r) => (
            <li key={r.userId}>
              <button type="button" onClick={() => void show(r)} className={`flex items-center gap-3 py-2.5 text-left ${r.me ? "-mx-3 w-[calc(100%+1.5rem)] rounded-[var(--radius-sm)] bg-surface-raised px-3" : "w-full"}`}>
                <span className={`tabular w-7 text-body font-bold ${r.place <= 3 ? "text-gold" : "text-text-secondary"}`}>{r.place}</span>
                <span className="w-9 shrink-0">
                  <Kit row={r} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{r.team ?? r.username}</span>
                  <span className="block truncate text-caption text-text-secondary">
                    <PlayerName name={r.username} /> <span aria-hidden>{flag(r.country)}</span>
                  </span>
                </span>
                <span className="tabular text-title font-semibold">{r.points}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {clanId && board && !failed && (
        <div className="mt-5 space-y-2 text-caption text-text-secondary">
          {board.winner && (
            <p className="flex items-center gap-2">
              <span className="text-gold"><Icon name="trophy" size={16} /></span>
              <span>Gameweek {board.winner.gameweek} winner: <b className="text-text">{board.winner.usernames.join(" and ")}</b>, {board.winner.points} points</span>
            </p>
          )}
          <p>
            Every member&apos;s own football team, ranked by points. Members without a team aren&apos;t in the table.{" "}
            <Link href="/team" className="font-semibold text-text underline underline-offset-4">Your team</Link>
          </p>
        </div>
      )}

      {open && (
        <Sheet label={open.row.team ?? open.row.username} onClose={() => setOpen(null)}>
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="truncate text-title font-semibold">{open.row.team ?? open.row.username}</h2>
            <p className="tabular shrink-0 text-caption text-text-secondary">
              Gameweek {board?.gameweek}: <span className="text-title font-semibold text-text">{open.squad.score.points}</span> pts
            </p>
          </div>
          <Pitch lineup={open.squad.lineup} cards={open.squad.cards} score={open.squad.score} />
        </Sheet>
      )}
    </div>
  );
}
