import Link from "next/link";

const TABS = [
  { id: "matches", href: "/matches", label: "Matches" },
  { id: "bets", href: "/bets", label: "My Bets" },
] as const;

/** Matches and My Bets share one place in the bottom navigation. */
export function MatchTabs({ on }: { on: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label="Matches and bets" className="mx-auto max-w-[560px] px-5 pt-4">
      <div className="grid grid-cols-2 rounded-full bg-surface p-1 text-caption font-semibold">
        {TABS.map((t) => (
          <Link key={t.id} href={t.href} replace aria-current={on === t.id ? "page" : undefined} className={`grid h-9 place-items-center rounded-full transition-colors ${on === t.id ? "bg-accent text-on-accent" : "text-text-secondary"}`}>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
