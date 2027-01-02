"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { loadFriends, requestFriend, respondFriend, type FriendsData } from "@/app/actions/social";
import { useStore } from "@/state/store";
import { inputClass } from "../AuthForm";
import { InviteBanner } from "../invite/InviteBanner";
import { PlayerFrame, PlayerName } from "../gems/Player";

const ADD_ERRORS: Record<string, string> = {
  unknown_user: "No player with that username.",
  self_friend: "That's you.",
  rate_limited: "You've sent a lot of requests today. Try again tomorrow.",
  not_signed_in: "Sign in to add friends.",
};

function ago(ms: number) {
  const m = Math.round((Date.now() - ms) / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

export function FriendsPanel() {
  const { mode } = useStore();
  const [data, setData] = useState<FriendsData | null>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => loadFriends().then(setData).catch(() => {}), []);
  useEffect(() => {
    if (mode !== "account") return;
    void load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [mode, load]);

  if (mode === "practice")
    return (
      <div className="py-14 text-center">
        <p className="text-title font-semibold">Your friends live here</p>
        <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Add friends, chat, send emotes and challenge them on any match.</p>
        <Link href="/signup" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
          Create account
        </Link>
      </div>
    );
  if (!data) return <div className="h-40" />;

  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const u = name.trim().replace(/^@/, "").toLowerCase();
          if (!u) return;
          setBusy(true);
          const r = await requestFriend(u);
          setBusy(false);
          if (!r.ok) return setNote({ text: ADD_ERRORS[r.error] ?? "Something went wrong. Try again.", bad: true });
          setName("");
          setNote({ text: r.status === "friends" ? `You and @${u} are now friends.` : `Request sent to @${u}.` });
          void load();
        }}
      >
        <input className={inputClass} placeholder="Add a friend by @username" autoCapitalize="none" spellCheck={false} value={name} onChange={(e) => { setName(e.target.value); setNote(null); }} aria-label="Friend's username" />
        <button type="submit" disabled={busy} className="pressable h-12 shrink-0 rounded-full bg-accent px-5 text-body font-semibold text-on-accent disabled:opacity-60">
          Add
        </button>
      </form>
      {note && <p className={`mt-2 text-caption ${note.bad ? "text-loss" : "text-text-secondary"}`} role="status">{note.text}</p>}

      <div className="mt-4">
        <InviteBanner />
      </div>

      {data.incoming.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-1 text-caption font-semibold uppercase tracking-wide text-text-tertiary">Requests</h2>
          <ul className="divide-y divide-hairline">
            {data.incoming.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <Avatar name={r.username} />
                <span className="min-w-0 flex-1 truncate text-body font-medium">@{r.username}</span>
                <button type="button" onClick={async () => { await respondFriend(r.id, true); void load(); }} className="pressable h-9 rounded-full bg-accent px-4 text-caption font-semibold text-on-accent">
                  Accept
                </button>
                <button type="button" onClick={async () => { await respondFriend(r.id, false); void load(); }} className="pressable h-9 rounded-full border border-hairline-strong px-4 text-caption font-semibold">
                  Ignore
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-1 text-caption font-semibold uppercase tracking-wide text-text-tertiary">Friends · {data.friends.length}</h2>
        {data.friends.length === 0 ? (
          <p className="py-6 text-caption text-text-secondary">No friends yet. Add someone by username, or invite the friends you watch football with.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {data.friends.map((f) => (
              <li key={f.id}>
                <Link href={`/community/chat/${f.username}`} className="pressable flex items-center gap-3 py-3">
                  <Avatar name={f.username} ring={f.won > f.lost ? "win" : f.won < f.lost ? "loss" : undefined} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="truncate text-body font-semibold"><PlayerName name={f.username} /></span>
                      <span className="tabular shrink-0 text-micro text-text-tertiary" title="Your record against them: wins, losses, draws">
                        {f.won}W {f.lost}L{f.drawn ? ` ${f.drawn}D` : ""}
                      </span>
                    </div>
                    <p className={`truncate text-caption ${f.unread ? "font-semibold text-text" : "text-text-secondary"}`}>
                      {f.last ? `${f.last.mine ? "You: " : ""}${f.last.text}` : "Say hi or send a challenge"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {f.last && <span className="text-micro text-text-tertiary">{ago(f.last.at)}</span>}
                    {f.unread > 0 && <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-on-accent">{f.unread}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.outgoing.length > 0 && (
        <p className="mt-4 text-caption text-text-tertiary">Waiting for {data.outgoing.map((o) => `@${o.username}`).join(", ")} to accept.</p>
      )}
    </div>
  );
}

export function Avatar({ name, ring, size = 44 }: { name: string; ring?: "win" | "loss"; size?: number }) {
  return (
    <PlayerFrame name={name}>
      <span
        className={`grid shrink-0 place-items-center rounded-full border-2 font-display font-bold uppercase ${ring === "win" ? "border-win" : ring === "loss" ? "border-loss" : "border-hairline-strong"}`}
        style={{ width: size, height: size, fontSize: size * 0.38 }}
      >
        {name.charAt(0)}
      </span>
    </PlayerFrame>
  );
}
