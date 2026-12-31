import Link from "next/link";
import { requestTime } from "@/lib/now";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { MatchTabs } from "@/components/MatchTabs";
import { MatchRow } from "@/components/MatchRow";
import { COMPETITIONS } from "@/lib/data/competitions";
import { upcoming, type Fixture } from "@/lib/data/fixtures";
import { dayKey } from "@/lib/data/legs";

export const metadata = { title: "Matches" };

export default function MatchesPage(props: PageProps<"/matches">) {
  return (
    <>
      <Header title={<h1 className="text-title font-semibold">Matches</h1>} />
      <MatchTabs on="matches" />
      <Suspense fallback={<div className="mx-auto h-24 max-w-[560px]" />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

function dayName(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    weekday: dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
    date: dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
  };
}

async function Content({ searchParams }: { searchParams: PageProps<"/matches">["searchParams"] }) {
  const now = await requestTime();
  const sp = await searchParams;
  const all = upcoming(now);
  const days = [...new Set(all.map((f) => dayKey(f.kickoff)))];
  const day = typeof sp.day === "string" && days.includes(sp.day) ? sp.day : days[0];
  const comp = typeof sp.comp === "string" ? sp.comp : "all";
  const onDay = all.filter((f) => dayKey(f.kickoff) === day);
  const shown = comp === "all" ? onDay : onDay.filter((f) => f.competitionId === comp);
  const groups = COMPETITIONS.map((c) => ({ c, list: shown.filter((f) => f.competitionId === c.id) })).filter((g) => g.list.length);
  const compsToday = new Set(onDay.map((f) => f.competitionId));
  const href = (d: string, c: string) => `/matches?day=${d}${c !== "all" ? `&comp=${c}` : ""}`;

  return (
    <div className="mx-auto max-w-[560px]">
      <nav aria-label="Days" className="no-scrollbar flex gap-2 overflow-x-auto px-5 pt-4">
        {days.slice(0, 40).map((d) => {
          const n = dayName(d);
          const on = d === day;
          return (
            <Link key={d} href={href(d, "all")} scroll={false} aria-current={on ? "date" : undefined} className={`pressable flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[var(--radius-md)] ${on ? "border border-transparent bg-accent text-on-accent" : "border border-hairline text-text-secondary hover:text-text"}`}>
              <span className="text-micro font-medium">{n.weekday}</span>
              <span className="tabular text-caption font-semibold">{n.date.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
      <nav aria-label="Competitions" className="no-scrollbar mouse-wrap flex gap-2 overflow-x-auto px-5 pt-3">
        {[{ id: "all", name: "All" }, ...COMPETITIONS.filter((c) => compsToday.has(c.id))].map((c) => (
          <Link key={c.id} href={href(day, c.id)} scroll={false} className={`pressable h-8 shrink-0 rounded-full px-3.5 text-caption leading-8 font-semibold ${comp === c.id ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary hover:text-text"}`}>
            {c.name}
          </Link>
        ))}
      </nav>
      <div className="space-y-6 px-5 pt-5">
        {groups.map(({ c, list }) => (
          <section key={c.id}>
            <h2 className="mb-1 flex items-center justify-between text-caption font-semibold text-text-secondary">
              <span>{c.name}</span>
              <span className="text-text-tertiary">{(list[0] as Fixture).round}</span>
            </h2>
            {list.map((f) => (
              <MatchRow key={f.id} f={f} />
            ))}
          </section>
        ))}
        {groups.length === 0 && <p className="py-16 text-center text-text-secondary">No matches on this day.</p>}
      </div>
    </div>
  );
}
