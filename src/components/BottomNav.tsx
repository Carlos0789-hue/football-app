"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { unreadCount } from "@/app/actions/social";
import { useStore } from "@/state/store";
import "./home/home.css";

/** The icons from the design, on a 48 x 36 grid. */
const TABS: { href: string; root: string; label: string; icon: string }[] = [
  { href: "/", root: "/", label: "Home", icon: "M24 1.500 6.500 17.300h5V34h9.300V22.500h6.400V34h9.300V17.300h5z" },
  {
    href: "/matches",
    root: "/matches",
    label: "Matches",
    icon: "M8 5h5V1.500h3.500V5h15V1.500H35V5h5q2.500 0 2.500 2.500v23.500Q42.500 33.500 40 33.500H8Q5.500 33.500 5.500 31V7.500Q5.500 5 8 5Zm.8 7.500v17.700h30.400V12.500ZM12.500 20h5v2.800h-5Zm18 0h5v2.800h-5ZM22.600 15.500h2.800v4.400h4v2.900h-4v4.400h-2.800v-4.400h-4v-2.900h4Z",
  },
  {
    href: "/team",
    root: "/team",
    label: "Team",
    icon: "M24 2.500a6.300 6.300 0 1 1 0 12.600 6.300 6.300 0 0 1 0-12.600ZM11 7.500a5 5 0 0 1 5.300 3.300 9 9 0 0 0 2 5.300A5 5 0 1 1 11 7.500ZM37 7.500a5 5 0 1 1-7.300 8.600 9 9 0 0 0 2-5.300A5 5 0 0 1 37 7.500ZM12.500 33c0-9 4.500-15 11.500-15s11.500 6 11.500 15ZM1 31c0-7.500 3.500-12 10-12 2 0 3.600.4 5 1.200-3.300 2.600-5 6.300-5.300 10.800ZM47 31c0-7.500-3.500-12-10-12-2 0-3.600.4-5 1.200 3.300 2.600 5 6.300 5.300 10.800Z",
  },
  {
    href: "/community?tab=clans",
    root: "/community",
    label: "Clan",
    icon: "M17.500 3a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15ZM32.500 5a6.500 6.500 0 1 1-5.500 10 11 11 0 0 0 .6-8A6.500 6.500 0 0 1 32.500 5ZM4 33.500c0-8 5-13 13.500-13S31 25.500 31 33.500ZM34 33.500c0-5.500-2-9.700-5.300-12.300 1-.4 2.300-.7 3.800-.7 7 0 11.500 4.500 11.500 13Z",
  },
  { href: "/leaderboard", root: "/leaderboard", label: "Ranking", icon: "M6 15h9.500v18.500H6ZM19.300 2h9.500v31.500h-9.500ZM32.500 19H42v14.500h-9.500Z" },
];

export function BottomNav() {
  return (
    <Suspense fallback={<Nav path={null} />}>
      <LiveNav />
    </Suspense>
  );
}

function LiveNav() {
  return <Nav path={usePathname()} />;
}

function Nav({ path }: { path: string | null }) {
  const { bets, mode } = useStore();
  const open = bets.filter((b) => b.status === "open").length;
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (mode !== "account") return;
    const check = () => unreadCount().then(setUnread).catch(() => {});
    void check();
    const t = setInterval(() => document.visibilityState === "visible" && check(), 30_000);
    return () => clearInterval(t);
  }, [mode, path]);
  return (
    <nav className="tabs" aria-label="Main">
      <ul>
        {TABS.map((t) => {
          const active = path !== null && (t.root === "/" ? path === "/" : path.startsWith(t.root) || (t.root === "/matches" && path.startsWith("/bets")));
          const count = t.root === "/community" ? unread : t.root === "/matches" ? open : 0;
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? "page" : undefined}>
                <svg viewBox="0 0 48 36" aria-hidden>
                  <path d={t.icon} fillRule="evenodd" />
                </svg>
                {t.label}
                {count > 0 && <span className="tabular">{count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
