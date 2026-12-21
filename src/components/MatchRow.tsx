import Link from "next/link";
import { CLUBS } from "@/lib/data/clubs";
import type { Fixture } from "@/lib/data/fixtures";
import { legFor } from "@/lib/data/legs";
import { resultMarket } from "@/lib/data/odds";
import { Kit } from "./Kit";
import { LocalTime } from "./LocalTime";
import { OddsButton } from "./OddsButton";

/** One match in a list: teams on the left, the three result prices on the right. */
export function MatchRow({ f, showDay }: { f: Fixture; showDay?: boolean }) {
  const home = CLUBS[f.homeId];
  const away = CLUBS[f.awayId];
  const market = resultMarket(f);
  return (
    <div className="flex items-center gap-3 border-b border-hairline py-3 last:border-b-0">
      <Link href={`/matches/${f.id}`} className="pressable flex min-w-0 flex-1 items-center gap-3">
        <div className="w-12 shrink-0 text-caption text-text-secondary">
          <LocalTime ms={f.kickoff} format={showDay ? "day" : "time"} />
          {showDay && (
            <span className="block text-text-tertiary">
              <LocalTime ms={f.kickoff} format="time" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {[home, away].map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <Kit club={c} size={18} />
              <span className="truncate text-body font-medium">{c.name}</span>
            </div>
          ))}
        </div>
      </Link>
      {market && (
        <div className="flex w-[156px] shrink-0 gap-1.5 sm:w-[192px]">
          {market.selections.map((s) => (
            <OddsButton key={s.id} leg={legFor(f, market, s)} compact />
          ))}
        </div>
      )}
    </div>
  );
}
