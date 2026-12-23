import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChallengeButton } from "@/components/ChallengeButton";
import { Header } from "@/components/Header";
import { Icon } from "@/components/icons";
import { Kit } from "@/components/Kit";
import { LocalTime } from "@/components/LocalTime";
import { Markets, type MarketView } from "@/components/Markets";
import { CLUBS } from "@/lib/data/clubs";
import { competitionById, fixtureById } from "@/lib/data/fixtures";
import { legFor, selectionLabel } from "@/lib/data/legs";
import { marketsFor } from "@/lib/data/odds";
import { MAX_WIN } from "@/lib/engine/config";
import { coins } from "@/lib/format";

export default function MatchPage(props: PageProps<"/matches/[id]">) {
  return (
    <>
      <Header
        title={
          <Link href="/matches" className="-my-2 inline-flex items-center gap-1 py-2 text-body font-medium text-text-secondary hover:text-text">
            <Icon name="chevronLeft" size={18} /> Matches
          </Link>
        }
      />
      <Suspense fallback={<div className="mx-auto h-64 max-w-[560px]" />}>
        <Match params={props.params} />
      </Suspense>
    </>
  );
}

async function Match({ params }: { params: PageProps<"/matches/[id]">["params"] }) {
  const { id } = await params;
  const f = fixtureById(id);
  if (!f) notFound();
  const home = CLUBS[f.homeId];
  const away = CLUBS[f.awayId];
  const comp = competitionById(f.competitionId);
  const views: MarketView[] = marketsFor(f).map((m) => ({
    id: m.id,
    name: m.name.replace(/^Home goals/, `${home.name} goals`).replace(/^Away goals/, `${away.name} goals`),
    group: m.group,
    legs: m.selections.map((s) => ({
      label: buttonLabel(m.id, s.label, selectionLabel(f, s), home.code, away.code, home.name, away.name),
      leg: legFor(f, m, s),
    })),
  }));

  return (
    <div className="mx-auto max-w-[560px] px-5">
      <section className="animate-rise pt-6 pb-6 text-center">
        <p className="text-caption text-text-secondary">
          {comp.name} · {f.round}
        </p>
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex flex-col items-center gap-2">
            <Kit club={home} size={72} />
            <span className="text-title font-semibold leading-tight">{home.name}</span>
          </div>
          <div>
            <p className="font-display text-display font-bold [font-stretch:110%]">
              <LocalTime ms={f.kickoff} format="time" />
            </p>
            <p className="text-caption text-text-secondary">
              <LocalTime ms={f.kickoff} format="day" />
            </p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <Kit club={away} size={72} />
            <span className="text-title font-semibold leading-tight">{away.name}</span>
          </div>
        </div>
        <p className="mt-5 text-caption text-text-secondary">
          {f.tier === "big" ? "Big Match · " : ""}Win up to <span className="tabular font-semibold text-text">{coins(MAX_WIN[f.tier])}</span> coins
        </p>
        <ChallengeButton matchId={f.id} home={home} away={away} />
      </section>
      <Markets markets={views} />
    </div>
  );
}

/** Keep buttons short: results use club codes, longer labels swap names for codes. */
function buttonLabel(marketId: string, raw: string, full: string, hc: string, ac: string, hn: string, an: string) {
  if (marketId.endsWith("-result")) return raw === "Home" ? hc : raw === "Away" ? ac : "Draw";
  if (marketId === "double-chance") return { "Home or draw": "1X", "Home or away": "12", "Draw or away": "X2" }[raw] ?? raw;
  if (full.length <= 14) return full;
  return full.replace(hn, hc).replace(an, ac);
}
