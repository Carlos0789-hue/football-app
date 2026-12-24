"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadClanRanking, type ClanRank } from "@/app/actions/clans";
import { Icon } from "@/components/icons";
import { countryList } from "@/lib/countries";
import { Crest } from "./Crest";

/** Clans of the world or one country, by Clan War trophies or by bets won this month. */
export function ClanRanking() {
  const [by, setBy] = useState<"trophies" | "bets">("trophies");
  const [country, setCountry] = useState("");
  const [data, setData] = useState<{ key: string; rows: ClanRank[] | null } | null>(null);
  const [countries] = useState(countryList);
  const key = `${by}:${country}`;
  useEffect(() => {
    let gone = false;
    loadClanRanking(by, country || null)
      .then((rows) => !gone && setData({ key: `${by}:${country}`, rows }))
      .catch(() => !gone && setData({ key: `${by}:${country}`, rows: null }));
    return () => {
      gone = true;
    };
  }, [by, country]);
  const ready = data?.key === key;

  return (
    <div>
      <div className="mt-4 flex items-center justify-between gap-3 text-caption">
        <div className="flex gap-4 font-semibold">
          {(["trophies", "bets"] as const).map((b) => (
            <button key={b} type="button" aria-pressed={by === b} onClick={() => setBy(b)} className={`h-10 ${by === b ? "text-text underline decoration-2 underline-offset-8" : "text-text-secondary"}`}>
              {b === "trophies" ? "War trophies" : "Bets won"}
            </button>
          ))}
        </div>
        <select aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)} className="h-9 max-w-[45%] rounded-[var(--radius-sm)] border border-hairline bg-transparent px-2 font-semibold">
          <option value="">World</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>
      {!ready && <div className="h-60" />}
      {ready && !data.rows?.length && (
        <p className="py-16 text-center text-body text-text-secondary">
          {data.rows ? "No clans here yet. " : "The ranking couldn't be loaded. "}
          {data.rows && <Link href="/community?tab=clans" className="font-semibold text-text underline underline-offset-2">Start one</Link>}
        </p>
      )}
      {ready && (
        <ol className="mt-3 divide-y divide-hairline border-t border-hairline">
          {data.rows?.map((c) => (
            <li key={c.id} className={c.mine ? "-mx-3 rounded-[var(--radius-sm)] bg-surface-raised px-3" : ""}>
              <Link href={`/community/clans/${c.id}`} className="pressable flex items-center gap-3 py-3">
                <span className="tabular w-7 text-caption font-semibold text-text-secondary">{c.place}</span>
                <Crest look={c} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{c.name}</span>
                  <span className="tabular text-caption text-text-secondary">Level {c.level}, {c.members} {c.members === 1 ? "player" : "players"}</span>
                </span>
                {by === "trophies" ? (
                  <span className="tabular flex items-center gap-1 text-body font-semibold text-gold"><Icon name="trophy" size={15} /> {c.trophies}</span>
                ) : (
                  <span className="tabular text-right text-body font-semibold">{c.won}<span className="font-normal text-text-tertiary"> of {c.placed}</span></span>
                )}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
