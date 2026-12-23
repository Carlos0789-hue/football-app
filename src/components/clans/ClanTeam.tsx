import type { ClanMember, ClanView } from "@/app/actions/clans";
import { PlayerCard } from "@/components/card/PlayerCard";
import { Avatar } from "@/components/social/FriendsPanel";
import { formation } from "@/lib/clans/lineup";
import { STARTERS } from "@/lib/clans/rules";
import { SectionLabel } from "./ui";

const LINE_NAMES = ["Attack", "Midfield", "Defence", "Goal"];

/** The clan team: members' own cards, the best bettors in the starting eleven. */
export function ClanTeam({ clan }: { clan: ClanView }) {
  const placed = clan.members.filter((m) => m.slot !== null).sort((a, b) => a.slot! - b.slot!);
  const lines = formation(placed.slice(0, STARTERS));
  const bench = placed.slice(STARTERS);
  return (
    <div className="pt-5">
      <div className="mb-4 flex items-baseline justify-between">
        <SectionLabel>Starting eleven</SectionLabel>
        {clan.rating !== null && <span className="tabular text-caption text-text-secondary">Team rating <b className="text-title text-text">{clan.rating}</b></span>}
      </div>
      <div className="space-y-3">
        {lines.map((line, l) => (
          <ul key={l} aria-label={LINE_NAMES[l]} className="flex justify-center gap-2">
            {line.map((m, i) => <li key={m?.id ?? i} className="w-[23%] max-w-[104px]">{m ? <Seat m={m} /> : <Empty />}</li>)}
          </ul>
        ))}
      </div>
      <p className="mt-5 text-caption text-text-secondary">
        The line-up is set every Monday from betting form: what 100 coins returned on average over the last 28 days. How much you stake makes no difference. The starters play the Clan War duels.
      </p>

      <section className="mt-7">
        <SectionLabel>Bench</SectionLabel>
        {bench.length === 0 && <p className="py-2 text-caption text-text-tertiary">{placed.length < STARTERS ? `${STARTERS - placed.length} starting places are still free.` : "Nobody on the bench."}</p>}
        <ul className="divide-y divide-hairline">
          {bench.map((m) => (
            <li key={m.id} className={`flex items-center gap-3 py-2 ${m.me ? "font-semibold" : ""}`}>
              {m.card ? <span className="w-9 shrink-0"><PlayerCard face={{ ...m.card, stats: undefined }} /></span> : <Avatar name={m.username} size={36} />}
              <span className="min-w-0 flex-1 truncate text-body">{m.username}</span>
              <span className="tabular text-caption text-text-secondary">{m.form === null ? "No form yet" : `Form ${m.form}`}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Seat({ m }: { m: ClanMember }) {
  return (
    <div className="text-center">
      {m.card ? (
        <PlayerCard face={{ ...m.card, stats: undefined }} />
      ) : (
        <div className="grid aspect-[5/7] place-items-center rounded-[var(--radius-sm)] border border-hairline-strong"><Avatar name={m.username} size={36} /></div>
      )}
      <p className={`mt-1 truncate text-micro ${m.me ? "font-bold" : "font-medium"}`}>{m.username}</p>
      <p className="tabular text-micro text-text-tertiary">{m.form === null ? "–" : m.form}</p>
    </div>
  );
}

function Empty() {
  return <div className="aspect-[5/7] rounded-[var(--radius-sm)] border border-dashed border-hairline-strong" aria-label="Free place" />;
}
