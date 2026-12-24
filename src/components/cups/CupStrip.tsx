"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadCups, type CupsData } from "@/app/actions/cups";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/LocalTime";
import { cupOnSale, publicCup, type PublicCup } from "@/lib/cups/cups";
import { useStore } from "@/state/store";

/** Home: the public cup with tickets on sale, and cups that wait for this player. */
export function CupStrip() {
  const { mode } = useStore();
  const [data, setData] = useState<CupsData | null>(null);
  const [preview, setPreview] = useState<PublicCup | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the calendar is only known in the browser
    if (mode === "practice") setPreview(cupOnSale(Date.now()) ?? null);
    // Home works without this row.
    if (mode === "account") loadCups().then(setData).catch(() => {});
  }, [mode]);

  const cup = data ? publicCup(data.offer?.edition ?? null) : preview;
  const waiting = data?.cups.filter((c) => c.toPick || (!c.joined && c.status === "open")) ?? [];
  if (!cup && !waiting.length) return null;
  return (
    <section className="space-y-2">
      {cup && !data?.offer?.joined && (
        <Link href="/cups" className="pressable block overflow-hidden rounded-[var(--radius-lg)] bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork */}
          <img src={`/cups/${cup.id}.webp`} alt="" loading="lazy" className="block aspect-[16/11] w-full object-cover object-[50%_75%]" />
          <span className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block font-display text-heading font-bold">{cup.name}</span>
              <span className="block text-caption text-text-secondary">Starts <LocalTime ms={data?.offer?.firstKickoff ?? cup.starts} format="day" />. The ticket comes with its own jersey.</span>
            </span>
            <span className="shrink-0 rounded-full bg-text px-4 py-2 text-caption font-semibold text-bg">Tickets</span>
          </span>
        </Link>
      )}
      {waiting.slice(0, 3).map((c) => (
        <Link key={c.id} href={`/cups/${c.id}`} className="pressable flex items-center gap-4 rounded-[var(--radius-md)] border border-hairline p-4">
          <Icon name="trophy" size={22} className="shrink-0 text-text-secondary" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-semibold">{c.name}</span>
            <span className="block text-caption text-text-secondary">{c.toPick ? "A round is open. Make your picks." : "Your clan has a cup. Joining is free."}</span>
          </span>
          <Icon name="chevronRight" size={18} className="text-text-tertiary" />
        </Link>
      ))}
    </section>
  );
}
