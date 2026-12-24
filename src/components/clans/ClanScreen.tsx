"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { dropInvite, joinClan, loadClan, type ClanView } from "@/app/actions/clans";
import { loadClanGround, type ClanGround as Ground } from "@/app/actions/clan-ground";
import { Icon } from "@/components/icons";
import { clanJerseyId } from "@/lib/card/shop";
import { BUNDLES } from "@/lib/clans/ground";
import { CLAN_SIZE } from "@/lib/clans/rules";
import { useStore } from "@/state/store";
import { ClanChat } from "./ClanChat";
import { ClanGround } from "./ClanGround";
import { ClanMembers } from "./ClanMembers";
import { ClanPot } from "./ClanPot";
import { ClanTeam } from "./ClanTeam";
import { ClanWar } from "./ClanWar";
import { Crest } from "./Crest";
import { ErrorLine, lineButton, solidButton } from "./ui";

const TABS = ["Chat", "Team", "War", "Pot", "Members"] as const;
type Tab = (typeof TABS)[number];

export function ClanScreen({ id }: { id: string }) {
  const { mode, refresh } = useStore();
  const [clan, setClan] = useState<ClanView | null | undefined>(undefined);
  const [ground, setGround] = useState<Ground | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("Chat");

  const loadGround = useCallback(async () => {
    // The clan page works without its ground.
    const g = await loadClanGround(id).catch(() => null);
    setGround((before) => g ?? before ?? null);
  }, [id]);
  const load = useCallback(async () => {
    void loadGround();
    try {
      setClan(await loadClan(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id, loadGround]);
  useEffect(() => {
    if (mode === "loading") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load; a clan pot may pay out during it
    void load().then(() => (mode === "account" ? refresh() : undefined));
  }, [mode, load, refresh]);

  if (clan === undefined)
    return failed ? (
      <div className="py-20 text-center">
        <p className="text-title font-semibold">This clan couldn&apos;t be loaded</p>
        <button type="button" onClick={load} className={`${lineButton} mx-auto mt-5 max-w-[200px]`}>Try again</button>
      </div>
    ) : (
      <div className="h-60" />
    );
  if (clan === null)
    return (
      <div className="py-20 text-center">
        <p className="text-title font-semibold">This clan no longer exists</p>
        <Link href="/community?tab=clans" className={`${lineButton} mx-auto mt-5 max-w-[200px]`}>All clans</Link>
      </div>
    );

  const shown = clan.role ? tab : "Team";
  // The one the clan wears, or else the newest.
  const gift = ground?.gifts.find((g) => g.bundle === ground.jersey) ?? ground?.gifts[0];
  return (
    <div>
      {ground ? <ClanGround clan={clan} ground={ground} onChange={loadGround} /> : ground === undefined && <div className="-mx-5 aspect-[390/220] bg-surface" />}
      <div className="flex items-center gap-4 pt-5">
        <Crest look={clan} size={68} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-heading font-semibold">{clan.name}</h1>
          {clan.motto && <p className="text-caption text-text-secondary">{clan.motto}</p>}
          <p className="tabular mt-1 flex items-center gap-3 text-caption text-text-secondary">
            <span className="flex items-center gap-1 font-semibold text-gold"><Icon name="trophy" size={14} /> {clan.trophies}</span>
            <span>Level {clan.level.level}</span>
            <span>{clan.members.length} of {CLAN_SIZE}</span>
          </p>
        </div>
      </div>

      {gift && <p className="mt-3 text-caption text-text-secondary">{BUNDLES.find((b) => b.id === gift.bundle)?.name} jersey and banner: <span className="font-semibold text-text">gift from {gift.from ?? "a member"}</span></p>}

      {!clan.role && <JoinBar clan={clan} onChange={load} />}

      {clan.role && (
        <div role="tablist" className="mt-5 grid grid-cols-5 border-b border-hairline text-caption font-semibold">
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`-mb-px h-11 border-b-2 transition-colors ${tab === t ? "border-text text-text" : "border-transparent text-text-secondary"}`}>
              {t}
            </button>
          ))}
        </div>
      )}

      {shown === "Chat" && <ClanChat clan={clan} onNews={load} />}
      {shown === "Team" && <ClanTeam clan={clan} jersey={ground?.jersey ? { jersey: clanJerseyId(ground.jersey, ground.colour) } : undefined} />}
      {shown === "War" && <ClanWar clanId={clan.id} />}
      {shown === "Pot" && <ClanPot clanId={clan.id} />}
      {shown === "Members" && <ClanMembers clan={clan} onChange={load} />}
    </div>
  );
}

function JoinBar({ clan, onChange }: { clan: ClanView; onChange: () => Promise<void> }) {
  const { mode } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = clan.members.length >= CLAN_SIZE;
  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    const r = await action().catch(() => ({ ok: false, error: "Something went wrong. Try again." }));
    if (!r.ok) setError(r.error ?? null);
    await onChange();
    setBusy(false);
  };
  if (mode !== "account")
    return (
      <Link href="/signup" className={`${solidButton} mt-5`}>Create an account to join</Link>
    );
  if (clan.pending === "request")
    return (
      <div className="mt-5">
        <p className="mb-3 text-center text-caption text-text-secondary">You asked to join. A leader will answer.</p>
        <button type="button" disabled={busy} onClick={() => run(() => dropInvite(clan.id))} className={lineButton}>Take back request</button>
      </div>
    );
  return (
    <div className="mt-5">
      <button type="button" disabled={busy || full} onClick={() => run(() => joinClan(clan.id))} className={solidButton}>
        {full ? "This clan is full" : clan.joinMode === "open" || clan.pending === "invite" ? "Join clan" : "Ask to join"}
      </button>
      <ErrorLine>{error}</ErrorLine>
    </div>
  );
}
