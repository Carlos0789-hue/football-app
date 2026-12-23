"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { unreadCount } from "@/app/actions/social";
import { useStore } from "@/state/store";
import { Icon, type IconName } from "./icons";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/matches", label: "Matches", icon: "matches" },
  { href: "/team", label: "Team", icon: "shirt" },
  { href: "/community", label: "Social", icon: "chat" },
  { href: "/leaderboard", label: "Rankings", icon: "trophy" },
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
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-bg/92 backdrop-blur-xl" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="mx-auto grid h-16 max-w-[560px] grid-cols-5">
        {TABS.map((t) => {
          const active = path !== null && (t.href === "/" ? path === "/" : path.startsWith(t.href) || (t.href === "/matches" && path.startsWith("/bets")));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-micro font-medium transition-colors duration-200 ${
                  active ? "text-text" : "text-text-tertiary hover:text-text-secondary"
                }`}
              >
                <Icon name={t.icon} size={22} />
                {t.label}
                {t.href === "/community" && unread > 0 && (
                  <span className="tabular absolute top-2 left-1/2 ml-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-text px-1 text-[10px] font-bold text-bg">{unread}</span>
                )}
                {t.href === "/matches" && open > 0 && (
                  <span className="tabular absolute top-2 left-1/2 ml-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-text px-1 text-[10px] font-bold text-bg">{open}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
