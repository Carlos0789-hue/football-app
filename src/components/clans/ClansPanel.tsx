"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { dropInvite, findClans, joinClan, loadMyClans, type ClanFace, type ClansHome } from "@/app/actions/clans";
import { inputClass } from "@/components/AuthForm";
import { Icon } from "@/components/icons";
import { CLAN_SIZE, FREE_CLANS } from "@/lib/clans/rules";
import { useStore } from "@/state/store";
import { ClanForm } from "./ClanForm";
import { ClubCard } from "./ClubCard";
import { Crest } from "./Crest";
import { Sheet } from "./Sheet";
import { ErrorLine, SectionLabel, smallLine, smallSolid, solidButton } from "./ui";

/** The Clans side of the community page: your clans, invites, and clans to join. */
export function ClansPanel() {
  const { mode, refresh } = useStore();
  const router = useRouter();
  const [home, setHome] = useState<ClansHome | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<ClanFace[] | null>(null);
  const [create, setCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      loadMyClans()
        .then((h) => {
          setHome(h);
          setFailed(false);
        })
        .catch(() => setFailed(true)),
    [],
  );
  useEffect(() => {
    if (mode !== "account") return;
    // A clan pot may have paid out while loading.
    void load().then(refresh);
  }, [mode, load, refresh]);
  useEffect(() => {
    let gone = false;
    const t = setTimeout(() => {
      findClans(query)
        .then((l) => !gone && setFound(l))
        .catch(() => !gone && setFound([]));
    }, query ? 300 : 0);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [query]);

  const mine = new Set(home?.mine.map((c) => c.id));
  const others = found?.filter((c) => !mine.has(c.id)) ?? [];

  return (
    <div className="space-y-8">
      {mode === "practice" && (
        <div className="py-6 text-center">
          <p className="text-title font-semibold">Play as a clan</p>
          <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Up to {CLAN_SIZE} friends, one team, one chat and a Clan War every week.</p>
          <Link href="/signup" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
            Create account
          </Link>
        </div>
      )}

      {mode === "account" && failed && !home && (
        <div className="py-6 text-center">
          <p className="text-body">Your clans couldn&apos;t be loaded.</p>
          <button type="button" onClick={load} className={`${smallLine} mt-3`}>Try again</button>
        </div>
      )}

      {home && home.invites.length > 0 && (
        <section>
          <SectionLabel>Invites</SectionLabel>
          <ul className="divide-y divide-hairline">
            {home.invites.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <Crest look={c} />
                <Link href={`/community/clans/${c.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{c.name}</span>
                  <span className="text-caption text-text-secondary">{c.members} of {CLAN_SIZE} players</span>
                </Link>
                <button type="button" onClick={async () => { await dropInvite(c.id); void load(); }} className={smallLine}>Decline</button>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await joinClan(c.id);
                    if (r.ok) router.push(`/community/clans/${c.id}`);
                    else setError(r.error);
                  }}
                  className={smallSolid}
                >
                  Join
                </button>
              </li>
            ))}
          </ul>
          <ErrorLine>{error}</ErrorLine>
        </section>
      )}

      {home && (
        <section>
          {home.mine.length > 0 && (
            <>
              <SectionLabel>Your clans</SectionLabel>
              <ul className="mb-5 divide-y divide-hairline">
                {home.mine.map((c) => (
                  <li key={c.id}>
                    <Link href={`/community/clans/${c.id}`} className="pressable flex items-center gap-3 py-3">
                      <Crest look={c} size={48} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-semibold">{c.name}</span>
                        <span className={`block truncate text-caption ${c.unread ? "font-semibold text-text" : "text-text-secondary"}`}>{c.last ?? "Say hello to your clan"}</span>
                      </span>
                      {c.openPot && <span className="shrink-0 text-micro font-semibold text-text-secondary">Pot open</span>}
                      {c.unread > 0 && <span className="tabular grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-on-accent">{c.unread > 99 ? "99+" : c.unread}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" onClick={() => setCreate(true)} className={solidButton}>
            <Icon name="plus" size={18} className="mr-2" /> Start a clan
          </button>
          {!home.club && <p className="mt-2 text-center text-micro text-text-tertiary">Starting a clan is part of Futero Club. You can join {FREE_CLANS} clans for free.</p>}
        </section>
      )}

      <section>
        <SectionLabel>Find a clan</SectionLabel>
        <input className={`${inputClass} mt-2`} placeholder="Search by name" aria-label="Search clans by name" value={query} maxLength={24} onChange={(e) => setQuery(e.target.value)} />
        {found && others.length === 0 && <p className="py-6 text-center text-caption text-text-secondary">{query ? "No clan with that name." : "No clans to join yet. Start the first one."}</p>}
        <ul className="mt-2 divide-y divide-hairline">
          {others.map((c) => (
            <li key={c.id}>
              <Link href={`/community/clans/${c.id}`} className="pressable flex items-center gap-3 py-3">
                <Crest look={c} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{c.name}</span>
                  <span className="tabular text-caption text-text-secondary">Level {c.level}, {c.members} of {CLAN_SIZE} players</span>
                </span>
                <span className="tabular flex shrink-0 items-center gap-1 text-caption font-semibold text-gold">
                  <Icon name="trophy" size={14} /> {c.trophies}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {create && (
        <Sheet title="Start a clan" onClose={() => setCreate(false)}>
          {home?.club ? (
            <ClanForm level={1} submit="Start clan" onSaved={(id) => router.push(`/community/clans/${id}`)} />
          ) : home?.clubFree ? (
            <div className="-mt-4 pb-4">
              <ClubCard onChange={load} />
            </div>
          ) : (
            <p className="mt-2 pb-6 text-body text-text-secondary">Only Futero Club members can start a clan. You can join one for free.</p>
          )}
        </Sheet>
      )}
    </div>
  );
}
