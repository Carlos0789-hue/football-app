import Link from "next/link";
import { requestTime } from "@/lib/now";
import { Suspense } from "react";
import { CardStrip } from "@/components/card/CardStrip";
import { ClanStrip } from "@/components/clans/ClanStrip";
import { CupStrip } from "@/components/cups/CupStrip";
import { BigMatch } from "@/components/BigMatch";
import { Header, Wordmark } from "@/components/Header";
import { Icon } from "@/components/icons";
import { MatchRow } from "@/components/MatchRow";
import { Progress } from "@/components/Progress";
import { Rivals } from "@/components/Rivals";
import { upcoming } from "@/lib/data/fixtures";

export default function Home() {
  return (
    <>
      <Header title={<Wordmark />} />
      <div className="mx-auto max-w-[560px] space-y-8 px-5 pt-5">
        <CardStrip />
        <Progress />
        <Suspense fallback={<div className="h-[300px] rounded-[var(--radius-lg)] bg-surface" />}>
          <Featured />
        </Suspense>
        <CupStrip />
        <ClanStrip />
        <Rivals />
        <Link href="/duels" className="pressable flex items-center gap-4 rounded-[var(--radius-md)] border border-hairline p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/50 text-gold">
            <Icon name="swords" size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold">Ranked Duels</p>
            <p className="text-caption text-text-secondary">Get matched with a player at your level. Five picks, most correct wins.</p>
          </div>
          <Icon name="chevronRight" size={18} className="text-text-tertiary" />
        </Link>
        <Suspense fallback={null}>
          <Upcoming />
        </Suspense>
      </div>
    </>
  );
}

async function Featured() {
  const now = await requestTime();
  const next = upcoming(now);
  const pick = next.slice(0, 120).find((f) => f.tier === "big") ?? next[0];
  return pick ? <BigMatch f={pick} /> : null;
}

async function Upcoming() {
  const now = await requestTime();
  const list = upcoming(now).filter((f) => f.tier !== "regular").slice(1, 9);
  return (
    <section>
      <SectionTitle title="Top matches" href="/matches" />
      <div>
        {list.map((f) => (
          <MatchRow key={f.id} f={f} showDay />
        ))}
      </div>
    </section>
  );
}

function SectionTitle({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-title font-semibold">{title}</h2>
      {href && (
        <Link href={href} className="-my-2 inline-flex items-center gap-0.5 py-2 text-caption font-medium text-text-secondary hover:text-text">
          See all <Icon name="chevronRight" size={14} />
        </Link>
      )}
    </div>
  );
}
