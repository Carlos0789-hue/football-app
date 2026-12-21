import Link from "next/link";
import { CLUBS } from "@/lib/data/clubs";
import { competitionById, type Fixture } from "@/lib/data/fixtures";
import { legFor } from "@/lib/data/legs";
import { resultMarket } from "@/lib/data/odds";
import { MAX_WIN } from "@/lib/engine/config";
import { coins } from "@/lib/format";
import { Kit } from "./Kit";
import { LocalTime } from "./LocalTime";
import { OddsButton } from "./OddsButton";

/** The one featured match on Home: large shirts, the stakes, three prices. */
export function BigMatch({ f }: { f: Fixture }) {
  const home = CLUBS[f.homeId];
  const away = CLUBS[f.awayId];
  const comp = competitionById(f.competitionId);
  const market = resultMarket(f);
  return (
    <section className="animate-rise rounded-[var(--radius-lg)] border border-hairline bg-surface p-5">
      <div className="flex items-center justify-between text-caption text-text-secondary">
        <span>
          {comp.name} · {f.round}
        </span>
        {f.tier === "big" && <span className="font-semibold text-text">Big Match</span>}
      </div>
      <Link href={`/matches/${f.id}`} className="pressable mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex flex-col items-center gap-2 text-center">
          <Kit club={home} size={64} />
          <span className="text-body font-semibold leading-tight">{home.name}</span>
        </div>
        <div className="text-center">
          <p className="font-display text-heading font-bold [font-stretch:110%]">
            <LocalTime ms={f.kickoff} format="time" />
          </p>
          <p className="text-caption text-text-secondary">
            <LocalTime ms={f.kickoff} format="day" />
          </p>
        </div>
        <div className="flex flex-col items-center gap-2 text-center">
          <Kit club={away} size={64} />
          <span className="text-body font-semibold leading-tight">{away.name}</span>
        </div>
      </Link>
      {market && (
        <div className="mt-5 flex gap-2">
          {market.selections.map((s) => (
            <OddsButton key={s.id} leg={legFor(f, market, s)} label={s.label === "Draw" ? "X" : s.label === "Home" ? home.code : away.code} />
          ))}
        </div>
      )}
      <p className="mt-3 text-micro text-text-tertiary">Win up to {coins(MAX_WIN[f.tier])} coins on this match.</p>
    </section>
  );
}
