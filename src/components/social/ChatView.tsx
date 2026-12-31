"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { respondChallenge } from "@/app/actions/friends";
import { blockPlayer } from "@/app/actions/safety";
import { loadChat, respondFriend, sendMessage, setMuted, type ChatData, type ChatMessage } from "@/app/actions/social";
import { coins } from "@/lib/format";
import { emoteById, type EmoteId } from "@/lib/social/emotes";
import { useStore } from "@/state/store";
import { PlayerName } from "../gems/Player";
import { Icon } from "../icons";
import { LocalTime } from "../LocalTime";
import { ChatChallengeSheet } from "./ChatChallengeSheet";
import { EmoteTray } from "./EmoteTray";
import { Avatar } from "./FriendsPanel";
import { ReportSheet } from "./ReportSheet";

export function ChatView({ username }: { username: string }) {
  const { mode, refresh } = useStore();
  const router = useRouter();
  const [chat, setChat] = useState<ChatData | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "not_friends" | "signed_out">("loading");
  const [text, setText] = useState("");
  const [tray, setTray] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);

  const load = useCallback(async () => {
    const r = await loadChat(username).catch(() => null);
    if (!r) return;
    if ("error" in r) return setState(r.error === "not_signed_in" ? "signed_out" : "not_friends");
    setChat(r);
    setState("ok");
  }, [username]);

  useEffect(() => {
    if (mode === "practice") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- signed-out visitors can't chat
      setState("signed_out");
      return;
    }
    if (mode !== "account") return;
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 4000);
    return () => clearInterval(t);
  }, [mode, load]);

  useEffect(() => {
    const newest = chat?.messages.at(-1)?.id ?? 0;
    if (newest !== lastId.current) {
      lastId.current = newest;
      bottom.current?.scrollIntoView({ block: "end" });
    }
  }, [chat]);

  async function send(kind: "text" | "emote", body: string) {
    if (!chat) return;
    setSending(true);
    const r = await sendMessage(chat.friend.id, kind, body);
    setSending(false);
    if (!r.ok) return setError(r.error === "rate_limited" ? "Slow down a little. Try again in a minute." : "Couldn't send. Try again.");
    setError(null);
    if (kind === "text") setText("");
    setTray(false);
    await load();
  }

  if (state === "signed_out")
    return (
      <p className="px-5 py-16 text-center text-body text-text-secondary">
        <Link href="/login" className="font-semibold text-text underline">Sign in</Link> to chat with friends.
      </p>
    );
  if (state === "not_friends")
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-title font-semibold">You&apos;re not friends with @{username}</p>
        <Link href="/community" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full border border-hairline-strong px-6 text-body font-semibold">
          Back to friends
        </Link>
      </div>
    );
  if (!chat) return <div className="h-40" />;

  return (
    <div className="mx-auto flex max-w-[560px] flex-col px-5" style={{ minHeight: "calc(100dvh - 12rem)" }}>
      <div className="flex items-center gap-3 border-b border-hairline py-3">
        <Avatar name={chat.friend.username} size={36} />
        <Link href={`/trophies/${chat.friend.username}`} className="min-w-0 flex-1 truncate text-body font-semibold">
          <PlayerName name={chat.friend.username} />
        </Link>
        <div className="relative">
          <button type="button" aria-label="Chat options" onClick={() => setMenu((m) => !m)} className="pressable grid h-9 w-9 place-items-center rounded-full border border-hairline-strong text-text-secondary">
            ···
          </button>
          {menu && (
            <div className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-[var(--radius-md)] border border-hairline-strong bg-surface-raised text-body shadow-lg">
              <button type="button" onClick={async () => { await setMuted(chat.friend.id, !chat.friend.muted); setMenu(false); void load(); }} className="block w-full px-4 py-3 text-left hover:bg-surface">
                {chat.friend.muted ? "Unmute" : "Mute"} @{chat.friend.username}
              </button>
              <button type="button" onClick={async () => { if (await respondFriend(chat.friend.id, false)) router.push("/community"); }} className="block w-full px-4 py-3 text-left text-loss hover:bg-surface">
                Remove friend
              </button>
              <button type="button" onClick={() => { setMenu(false); setReporting(true); }} className="block w-full px-4 py-3 text-left text-loss hover:bg-surface">
                Report
              </button>
              <button type="button" onClick={async () => { if (await blockPlayer(chat.friend.id).catch(() => false)) router.push("/community"); else setError("Couldn't block. Try again."); setMenu(false); }} className="block w-full px-4 py-3 text-left text-loss hover:bg-surface">
                Block
              </button>
            </div>
          )}
        </div>
      </div>

      <ol className="flex flex-1 flex-col gap-2 py-4" aria-live="polite">
        {chat.messages.length === 0 && <li className="py-10 text-center text-caption text-text-tertiary">Start the banter. Send a message, an emote or a challenge.</li>}
        {chat.messages.map((m) => (
          <Bubble key={m.id} m={m} friend={chat.friend.username} onChanged={() => { void load(); void refresh(); }} />
        ))}
        <div ref={bottom} />
      </ol>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-5 border-t border-hairline bg-bg/95 px-5 pt-2 pb-3 backdrop-blur-xl">
        {tray && <EmoteTray disabled={sending} onPick={(id: EmoteId) => send("emote", id)} />}
        {error && <p className="pb-2 text-caption text-loss" role="alert">{error}</p>}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void send("text", text);
          }}
        >
          <button type="button" aria-label="Emotes" aria-pressed={tray} onClick={() => setTray((t) => !t)} className={`pressable grid h-11 w-11 shrink-0 place-items-center rounded-full ${tray ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
            <Icon name="smile" size={20} />
          </button>
          <button type="button" aria-label="Challenge" onClick={() => setSheet(true)} className="pressable grid h-11 w-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-text-secondary">
            <Icon name="swords" size={19} />
          </button>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Message" aria-label="Message" className="h-11 min-w-0 flex-1 rounded-full border border-hairline bg-surface px-4 text-body outline-none focus:border-hairline-strong" />
          <button type="submit" aria-label="Send" disabled={sending || !text.trim()} className="pressable grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent disabled:opacity-40">
            <Icon name="send" size={18} />
          </button>
        </form>
      </div>

      {reporting && <ReportSheet id={chat.friend.id} username={chat.friend.username} onClose={() => setReporting(false)} onBlocked={() => router.push("/community")} />}
      {sheet && (
        <ChatChallengeSheet
          friend={chat.friend.username}
          onClose={() => setSheet(false)}
          onSent={() => {
            setSheet(false);
            void load();
            void refresh();
          }}
        />
      )}
    </div>
  );
}

function Bubble({ m, friend, onChanged }: { m: ChatMessage; friend: string; onChanged: () => void }) {
  const side = m.mine ? "self-end" : "self-start";
  if (m.kind === "emote") {
    const e = emoteById(m.body);
    return (
      <li className={`${side} animate-rise text-center`}>
        <span className="block text-[44px] leading-none" role="img" aria-label={e?.label ?? "Emote"}>
          {e?.glyph ?? "❔"}
        </span>
        <span className="text-micro text-text-tertiary">{e?.label}</span>
      </li>
    );
  }
  if (m.kind === "challenge" && m.challenge) return <ChallengeCard m={m} friend={friend} onChanged={onChanged} />;
  return (
    <li className={`${side} max-w-[80%] whitespace-pre-wrap break-words rounded-[20px] px-4 py-2.5 text-body ${m.mine ? "rounded-br-md bg-accent text-on-accent" : "rounded-bl-md bg-surface-raised"}`}>
      {m.body}
    </li>
  );
}

function ChallengeCard({ m, friend, onChanged }: { m: ChatMessage; friend: string; onChanged: () => void }) {
  const c = m.challenge!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const challenger = c.iAmChallenger ? "You" : `@${friend}`;
  const status =
    c.status === "pending" ? (c.iAmChallenger ? `Waiting for @${friend}` : "Your call") :
    c.status === "accepted" ? "On" :
    c.status === "declined" ? "Declined" :
    c.status === "void" ? "Not accepted in time · refunded" :
    c.result === "won" ? `You won ${coins(c.stake * 2)}` : c.result === "lost" ? "You lost" : "Draw · both stakes burned";

  async function respond(accept: boolean) {
    setBusy(true);
    const r = await respondChallenge(c.id, accept);
    setBusy(false);
    if (!r.ok) return setError(r.error === "insufficient_funds" ? "You don't have enough coins." : r.error === "daily_limit" ? "That's over your daily stake limit." : r.error === "on_break" ? "You're on a break from staking." : "This challenge is no longer open.");
    onChanged();
  }

  return (
    <li className={`${m.mine ? "self-end" : "self-start"} w-[85%] rounded-[var(--radius-md)] border border-hairline-strong p-4`}>
      <div className="flex items-center justify-between text-micro font-semibold uppercase tracking-wide text-text-tertiary">
        <span className="inline-flex items-center gap-1"><Icon name="swords" size={12} /> Challenge</span>
        <LocalTime ms={c.kickoff} format="dayTime" />
      </div>
      <Link href={`/matches/${c.matchId}`} className="mt-2 block text-body font-semibold">{c.matchLabel}</Link>
      <p className="mt-1 text-caption text-text-secondary">
        {challenger} {c.iAmChallenger ? "back" : "backs"} {c.challengerSideName} · {coins(c.stake)} each · pot {coins(c.stake * 2)}
      </p>
      <p className={`mt-3 text-caption font-semibold ${c.result === "won" ? "text-win" : c.result === "lost" ? "text-loss" : ""}`}>{status}</p>
      {c.status === "pending" && !c.iAmChallenger && (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => respond(true)} className="pressable h-10 flex-1 rounded-full bg-accent text-caption font-semibold text-on-accent disabled:opacity-60">
            Accept · {coins(c.stake)}
          </button>
          <button type="button" disabled={busy} onClick={() => respond(false)} className="pressable h-10 flex-1 rounded-full border border-hairline-strong text-caption font-semibold">
            Decline
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-caption text-loss" role="alert">{error}</p>}
    </li>
  );
}
