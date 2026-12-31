"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadChallenges } from "@/app/actions/friends";
import { createClient } from "@/lib/supabase/client";
import { DAILY_BETS_FREE, LEADERBOARD_MIN_BETS } from "@/lib/limits";
import { rivalsFrom } from "@/lib/social/rivals";
import { closeLastSeason } from "@/app/actions/season";
import { daysLeft } from "@/lib/season/pass";
import { useStore } from "@/state/store";
import { ClanRanking } from "./clans/ClanRanking";
import { PlayerFrame, PlayerName } from "./gems/Player";
import { Icon } from "./icons";

interface Row {
  place: number;
  user_id: string;
  username: string;
  country: string | null;
  placed: number;
  won: number;
  profit: number;
  /** Average return per 100 coins staked (the ranking). */
  per100: number;
}

type Tab = "world" | "country" | "friends" | "clans";

function flag(cc: string | null) {
  if (!cc || cc.length !== 2) return "";
  return String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Monthly betting leaderboard: average return per 100 coins staked, first bets of each day only, at least LEADERBOARD_MIN_BETS to qualify. */
export function LeaderboardView() {
  const { mode } = useStore();
  const [tab, setTab] = useState<Tab>("world");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [me, setMe] = useState<{ username: string; country: string | null } | null>(null);
  const [rivals, setRivals] = useState<string[]>([]);
  const [month, setMonth] = useState("This season");
  useEffect(() => {
    const left = daysLeft(Date.now());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the month is only known in the browser
    setMonth(`${new Date().toLocaleDateString("en-GB", { month: "long" })} season · ${left} ${left === 1 ? "day" : "days"} left`);
    void closeLastSeason();
  }, []);

  useEffect(() => {
    if (mode !== "account") return;
    const supabase = createClient();
    supabase.rpc("my_profile").then(({ data }) => {
      const p = (data as { username: string; country: string | null }[] | null)?.[0];
      if (p) setMe({ username: p.username, country: p.country });
    });
    loadChallenges().then((l) => setRivals(l ? rivalsFrom(l).map((r) => r.username) : [])).catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (tab === "clans") return;
    let supabase;
    try {
      supabase = createClient();
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRows([]);
      return;
    }
    const country = tab === "country" ? me?.country ?? null : null;
    if (tab === "country" && !country) {
      setRows([]);
      return;
    }
    setRows(null);
    supabase
      .rpc("leaderboard", { p_country: country, p_limit: tab === "friends" ? 500 : 100 })
      .then(({ data }) => {
        let list = (data as Row[] | null) ?? [];
        if (tab === "friends") {
          const set = new Set([...rivals, me?.username]);
          list = list.filter((r) => set.has(r.username)).map((r, i) => ({ ...r, place: i + 1 }));
        }
        setRows(list);
      });
  }, [tab, me, rivals]);

  const top = tab === "clans" ? [] : (rows?.slice(0, 3) ?? []);
  const rest = tab === "clans" ? [] : (rows?.slice(3) ?? []);

  return (
    <div className="mx-auto max-w-[560px] px-5 pt-4">
      <div role="tablist" className="grid grid-cols-4 rounded-full bg-surface p-1 text-caption font-semibold">
        {(["world", "country", "friends", "clans"] as const).map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-9 rounded-full capitalize transition-colors ${tab === t ? "bg-accent text-on-accent" : "text-text-secondary"}`}>
            {t}
          </button>
        ))}
      </div>
      <Link href="/duels" className="pressable mt-3 flex items-center justify-between rounded-[var(--radius-sm)] border border-hairline px-3.5 py-2.5 text-caption">
        <span className="inline-flex items-center gap-2 font-semibold"><Icon name="swords" size={15} className="text-gold" /> Ranked Duels</span>
        <span className="inline-flex items-center gap-0.5 text-text-secondary">Leagues and trophies <Icon name="chevronRight" size={14} /></span>
      </Link>
      {tab !== "clans" && (
        <p className="mt-3 text-center text-micro text-text-tertiary">{month} · ranked by what 100 coins return · first {DAILY_BETS_FREE} bets a day count · {LEADERBOARD_MIN_BETS} bets to qualify</p>
      )}

      {tab === "clans" && <ClanRanking />}
      {tab !== "clans" && rows === null && <div className="h-60" />}

      {tab !== "clans" && rows !== null && rows.length === 0 && (
        <div className="py-16 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold/40 text-gold">
            <Icon name="trophy" size={26} />
          </span>
          {tab === "country" && mode === "account" && !me?.country ? (
            <>
              <p className="mt-4 text-title font-semibold">Set your country</p>
              <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Choose your country on your profile to see where you rank at home.</p>
              <Link href="/profile" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
                Go to profile
              </Link>
            </>
          ) : (
            <>
              <p className="mt-4 text-title font-semibold">No one has qualified yet</p>
              <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Finish {LEADERBOARD_MIN_BETS} bets this month to enter the table. {mode !== "account" && "Create an account to take part."}</p>
            </>
          )}
        </div>
      )}

      {top.length > 0 && (
        <div className="mt-8 grid grid-cols-3 items-end gap-2 text-center">
          {[top[1], top[0], top[2]].map((r, i) =>
            r ? (
              <div key={r.user_id} className={`animate-rise flex flex-col items-center ${i === 1 ? "" : "pt-6"}`}>
                <PlayerFrame name={r.username}>
                  <span className={`grid place-items-center rounded-full border-2 font-display font-bold uppercase ${i === 1 ? "h-20 w-20 border-gold text-heading" : "h-16 w-16 border-hairline-strong text-title"}`}>
                    {r.username.charAt(0)}
                  </span>
                </PlayerFrame>
                <span className={`tabular relative z-10 -mt-3 grid h-6 w-6 place-items-center rounded-full text-micro font-bold ${i === 1 ? "bg-gold text-bg" : "bg-accent text-on-accent"}`}>{r.place}</span>
                <span className="mt-1.5 w-full truncate text-body font-semibold"><PlayerName name={r.username} /></span>
                <span className="tabular text-caption text-text-secondary">{r.per100} per 100</span>
              </div>
            ) : (
              <div key={i} />
            ),
          )}
        </div>
      )}

      {rest.length > 0 && (
        <ol className="mt-6 divide-y divide-hairline border-t border-hairline">
          {rest.map((r) => (
            <li key={r.user_id} className={`flex items-center gap-3 py-3 ${r.username === me?.username ? "-mx-3 rounded-[var(--radius-sm)] bg-surface-raised px-3" : ""}`}>
              <span className="tabular w-7 text-caption font-semibold text-text-secondary">{r.place}</span>
              <PlayerFrame name={r.username}>
                <span className="grid h-9 w-9 place-items-center rounded-full border border-hairline-strong text-caption font-bold uppercase">{r.username.charAt(0)}</span>
              </PlayerFrame>
              <span className="min-w-0 flex-1 truncate text-body font-medium">
                <PlayerName name={r.username} /> <span aria-hidden>{flag(r.country)}</span>
              </span>
              <span className="tabular text-caption text-text-tertiary">{r.won}/{r.placed}</span>
              <span className="tabular w-16 text-right text-body font-semibold" title="What 100 coins returned on average">{r.per100}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
