import Link from "next/link";
import { requestTime } from "@/lib/now";
import { Suspense } from "react";
import { CardStrip } from "@/components/card/CardStrip";
import { BigMatch } from "@/components/BigMatch";
import { Header, Wordmark } from "@/components/Header";
import { Icon } from "@/components/icons";
import { MatchRow } from "@/components/MatchRow";
import { upcoming } from "@/lib/data/fixtures";

export default function Home() {
  return (
    <>
      <Header title={<Wordmark />} />
      <div className="mx-auto max-w-[560px] space-y-8 px-5 pt-5">
        <CardStrip />
        <Level />
        <Suspense fallback={<div className="h-[300px] rounded-[var(--radius-lg)] bg-surface" />}>
          <Featured />
        </Suspense>
        <Rivals />
        <Suspense fallback={null}>
          <Upcoming />
        </Suspense>
      </div>
    </>
  );
}

function Level() {
  return (
    <section aria-label="Your level">
      <div className="flex items-baseline justify-between">
        <p className="text-title font-semibold">Level 1</p>
        <p className="tabular text-caption text-text-secondary">0 / 100 XP</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-raised">
        <div className="h-full w-[3%] rounded-full bg-text" />
      </div>
      <p className="mt-2 text-caption text-text-tertiary">Place your first bet to earn 20 XP.</p>
    </section>
  );
}

async function Featured() {
  const now = await requestTime();
  const next = upcoming(now);
  const pick = next.slice(0, 120).find((f) => f.tier === "big") ?? next[0];
  return pick ? <BigMatch f={pick} /> : null;
}

function Rivals() {
  return (
    <section>
      <SectionTitle title="Your rivals" />
      <Link href="/matches" className="pressable flex items-center gap-4 rounded-[var(--radius-md)] border border-hairline p-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-text-secondary">
          <Icon name="users" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold">Challenge a friend</p>
          <p className="text-caption text-text-secondary">Pick a match, name a friend, stake coins. Winner takes the pot.</p>
        </div>
        <Icon name="chevronRight" size={18} className="text-text-tertiary" />
      </Link>
    </section>
  );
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
        <Link href={href} className="inline-flex items-center gap-0.5 text-caption font-medium text-text-secondary hover:text-text">
          See all <Icon name="chevronRight" size={14} />
        </Link>
      )}
    </div>
  );
}
