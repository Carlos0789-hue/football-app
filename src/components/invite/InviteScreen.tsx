"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadInvites, type InvitesData } from "@/app/actions/invites";
import { CoinMark, Icon, type IconName } from "@/components/icons";
import { Avatar } from "@/components/social/FriendsPanel";
import { INVITE_BETS, INVITE_CAP, INVITE_REWARD, invitePath, type InviteState } from "@/lib/invite/rules";
import { useStore } from "@/state/store";
import { InviteScene } from "./InviteScene";
import { INVITE_TEXT, useShareInvite } from "./useShareInvite";

const solid = "pressable flex h-14 w-full items-center justify-center gap-2 rounded-full bg-accent text-title font-bold text-on-accent disabled:opacity-60";
const GUEST = { rank: 0, number: 54, shirtName: "You", shirtNumber: 10, jersey: "black", logo: "futero" };

export function InviteScreen() {
  const { mode } = useStore();
  const { name, note, share, copy, link } = useShareInvite();
  const [data, setData] = useState<InvitesData | null>(null);
  const [failed, setFailed] = useState(false);
  const [picture, setPicture] = useState<File | null>(null);
  const account = mode === "account";
  const username = data?.me.username;

  useEffect(() => {
    if (!account) return;
    loadInvites()
      .then((d) => (d ? setData(d) : setFailed(true)))
      .catch(() => setFailed(true));
  }, [account]);

  // Fetched ahead: phones only open the share menu straight after a tap.
  useEffect(() => {
    if (!username) return;
    let live = true;
    fetch(`${invitePath(username)}/picture`)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no picture"))))
      .then((b) => live && setPicture(new File([b], "futero-invite.jpg", { type: "image/jpeg" })))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [username]);

  function sendPicture() {
    if (!picture) return;
    if (navigator.canShare?.({ files: [picture] })) return void share(INVITE_TEXT, picture);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(picture);
    a.download = picture.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  return (
    <div className="mx-auto max-w-[560px]">
      <InviteScene face={data?.me.face ?? GUEST} effect={data?.me.effect ?? null} rival="Friend" />
      <div className="px-5">
        <h2 className="text-center font-display text-display font-extrabold uppercase italic">Who can beat you?</h2>
        <p className="mx-auto mt-1 max-w-[340px] text-center text-body text-text-secondary">Send your card to a friend. They create their own and you play each other from day one.</p>

        {mode === "practice" ? (
          <Link href="/signup" className={`${solid} mt-5`}>Create your card first</Link>
        ) : (
          <>
            <button type="button" disabled={!name} onClick={() => void share()} className={`${solid} mt-5`}>
              <Icon name="send" size={20} /> Send my invite
            </button>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <Small icon="chat" label="WhatsApp" disabled={!name} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${INVITE_TEXT} ${link()}`)}`, "_blank", "noopener")} />
              <Small icon="image" label="Picture" disabled={!picture} onClick={sendPicture} />
              <Small icon="link" label="Copy link" disabled={!name} onClick={() => void copy()} />
            </div>
          </>
        )}
        <p className="mt-2 h-5 text-center text-caption text-text-secondary" role="status">{note}</p>

        <section className="mt-3 rounded-[var(--radius-md)] border border-hairline-strong bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-title font-extrabold uppercase italic">Your reward</h2>
            <p className="flex items-center gap-1.5 text-title font-bold"><CoinMark size={16} />+{INVITE_REWARD}</p>
          </div>
          <p className="mt-1 text-caption text-text-secondary">
            For each friend who joins with your link and finishes {INVITE_BETS} bets in their first week, for up to {INVITE_CAP} friends.
          </p>
          {data && (
            <>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-raised">
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (data.rewarded / INVITE_CAP) * 100)}%` }} />
              </div>
              <p className="tabular mt-1.5 text-caption text-text-secondary">{data.rewarded} of {INVITE_CAP} rewards earned</p>
            </>
          )}
        </section>

        {account && (
          <section className="mt-6">
            <h2 className="font-display text-title font-extrabold uppercase italic">Friends you brought in</h2>
            {failed && <p className="py-4 text-caption text-text-secondary">We couldn&apos;t load your friends. Open this page again in a moment.</p>}
            {data?.friends.length === 0 && <p className="py-4 text-caption text-text-secondary">Nobody yet. Friends appear here as soon as they join with your link.</p>}
            <ul className="divide-y divide-hairline">
              {data?.friends.map((f) => (
                <li key={f.username} className="flex items-center gap-3 py-3">
                  <Avatar name={f.username} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold">@{f.username}</p>
                    <Progress state={f.state} />
                  </div>
                  {f.state.kind === "rewarded" && <p className="flex items-center gap-1.5 text-body font-bold"><CoinMark />+{INVITE_REWARD}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="mt-6 text-center text-caption text-text-tertiary">Futero is for adults. Only invite friends who are 18 or older.</p>
      </div>
    </div>
  );
}

function Progress({ state }: { state: InviteState }) {
  if (state.kind === "rewarded") return <p className="text-caption text-text-secondary">Reward earned</p>;
  if (state.kind === "ended") return <p className="text-caption text-text-secondary">Joined with your link</p>;
  return (
    <>
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {Array.from({ length: INVITE_BETS }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < state.bets ? "bg-accent" : "bg-surface-raised"}`} />
        ))}
      </div>
      <p className="tabular mt-1 text-caption text-text-secondary">
        {state.bets} of {INVITE_BETS} bets · {state.daysLeft} {state.daysLeft === 1 ? "day" : "days"} left
      </p>
    </>
  );
}

function Small({ icon, label, disabled, onClick }: { icon: IconName; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="pressable flex h-12 items-center justify-center gap-1.5 rounded-full border border-hairline-strong text-caption font-semibold disabled:opacity-50">
      <Icon name={icon} size={17} /> {label}
    </button>
  );
}
