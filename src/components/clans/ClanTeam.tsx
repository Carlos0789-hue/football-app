"use client";

import { useState } from "react";
import type { ClanMember, ClanView } from "@/app/actions/clans";
import { PlayerCardEffect, PlayerName } from "@/components/gems/Player";
import { PlayerCard } from "@/components/card/PlayerCard";
import { Avatar } from "@/components/social/FriendsPanel";
import { bestBettor, formation } from "@/lib/clans/lineup";
import { STARTERS } from "@/lib/clans/rules";
import { TeamLeaderboard } from "@/components/squad/TeamLeaderboard";
import { CaptainMark, CrownMark, SectionLabel } from "./ui";

const LINE_NAMES = ["Attack", "Midfield", "Defence", "Goal"];

/** The jersey the clan bought for everybody; it goes over each member's own. */
type ClanJersey = { jersey: string; colour: string };

/** Two views: the clan team, and the weekly competition between the members' own football teams. */
export function ClanTeam({ clan, jersey }: { clan: ClanView; jersey?: ClanJersey }) {
  const [view, setView] = useState<"eleven" | "table">("eleven");
  return (
    <div className="pt-4">
      <div role="tablist" className="mb-5 grid grid-cols-2 rounded-full bg-surface p-1 text-caption font-semibold">
        {(["eleven", "table"] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`h-9 rounded-full transition-colors ${view === v ? "bg-text text-bg" : "text-text-secondary"}`}>
            {v === "eleven" ? "Clan team" : "Competition"}
          </button>
        ))}
      </div>
      {view === "eleven" ? <Eleven clan={clan} jersey={jersey} /> : <TeamLeaderboard clanId={clan.id} />}
    </div>
  );
}

/** Members' own cards, the best bettors in the starting eleven. */
function Eleven({ clan, jersey }: { clan: ClanView; jersey?: ClanJersey }) {
  const placed = clan.members.filter((m) => m.slot !== null).sort((a, b) => a.slot! - b.slot!);
  const lines = formation(placed.slice(0, STARTERS));
  const bench = placed.slice(STARTERS);
  const best = bestBettor(placed);
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <SectionLabel>Starting eleven</SectionLabel>
        {clan.rating !== null && <span className="tabular text-caption text-text-secondary">Team rating <b className="text-title text-text">{clan.rating}</b></span>}
      </div>
      <div className="space-y-3">
        {lines.map((line, l) => (
          <ul key={l} aria-label={LINE_NAMES[l]} className="flex justify-center gap-2 pt-1">
            {line.map((m, i) => <li key={m?.id ?? i} className="w-[23%] max-w-[104px]">{m ? <Seat m={m} best={m === best} jersey={jersey} /> : <Empty />}</li>)}
          </ul>
        ))}
      </div>
      <p className="mt-5 text-caption text-text-secondary">
        The line-up is set every Monday from betting form: what 100 coins returned on average over the last 28 days. Only your first 2 bets a day count, and how much you stake makes no difference. The starters play the Clan War duels.
      </p>
      <ul className="mt-3 space-y-2 text-caption text-text-secondary">
        <li className="flex items-center gap-2"><CrownMark /> Best bettor this week{best ? `: ${best.username}` : ", once someone has form"}</li>
        <li className="flex items-center gap-2"><CaptainMark /> Captain: the clan leader</li>
      </ul>

      <section className="mt-7">
        <SectionLabel>Bench</SectionLabel>
        {bench.length === 0 && <p className="py-2 text-caption text-text-tertiary">{placed.length < STARTERS ? `${STARTERS - placed.length} starting places are still free.` : "Nobody on the bench."}</p>}
        <ul className="divide-y divide-hairline">
          {bench.map((m) => (
            <li key={m.id} className={`flex items-center gap-3 py-2 ${m.me ? "font-semibold" : ""}`}>
              {m.card ? <span className="w-9 shrink-0"><PlayerCardEffect name={m.username} still><PlayerCard face={{ ...m.card, ...jersey, stats: undefined }} /></PlayerCardEffect></span> : <Avatar name={m.username} size={36} />}
              <span className="flex min-w-0 flex-1 items-center gap-2 text-body"><span className="truncate"><PlayerName name={m.username} /></span>{m.role === "owner" && <CaptainMark />}</span>
              <span className="tabular text-caption text-text-secondary">{m.form === null ? "No form yet" : `Form ${m.form}`}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Seat({ m, best, jersey }: { m: ClanMember; best: boolean; jersey?: ClanJersey }) {
  return (
    <div className="text-center">
      <div className={`relative ${best ? "rounded-[var(--radius-sm)] bg-gold-soft ring-1 ring-gold" : ""}`}>
        {best && <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2"><CrownMark /></span>}
        {m.role === "owner" && <span className="absolute -right-1 bottom-0 z-10"><CaptainMark /></span>}
        {m.card ? (
          <PlayerCardEffect name={m.username} still>
            <PlayerCard face={{ ...m.card, ...jersey, stats: undefined }} />
          </PlayerCardEffect>
        ) : (
          <div className="grid aspect-[5/7] place-items-center rounded-[var(--radius-sm)] border border-hairline-strong"><Avatar name={m.username} size={36} /></div>
        )}
      </div>
      <p className={`mt-1 truncate text-micro ${m.me ? "font-bold" : "font-medium"}`}><PlayerName name={m.username} /></p>
      <p className="tabular text-micro text-text-tertiary">{m.form === null ? "–" : m.form}</p>
    </div>
  );
}

function Empty() {
  return <div className="aspect-[5/7] rounded-[var(--radius-sm)] border border-dashed border-hairline-strong" aria-label="Free place" />;
}
