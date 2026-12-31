"use client";

import Link from "next/link";
import { PlayerName } from "@/components/gems/Player";
import { useCallback, useEffect, useRef, useState } from "react";
import { deleteClanMessage, loadClanChat, reportClanMessage, sendClanMessage, shareBet, type ClanMessage, type ClanView } from "@/app/actions/clans";
import { blockPlayer } from "@/app/actions/safety";
import { setMuted } from "@/app/actions/social";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/LocalTime";
import { EmoteTray } from "@/components/social/EmoteTray";
import { isLeader } from "@/lib/clans/rules";
import { fixtureById } from "@/lib/data/fixtures";
import { legFor } from "@/lib/data/legs";
import { marketsFor } from "@/lib/data/odds";
import { odds } from "@/lib/format";
import { emoteById } from "@/lib/social/emotes";
import { useStore } from "@/state/store";
import { Sheet } from "./Sheet";
import { lineButton } from "./ui";

const POLL = 4_000;

/** Clan chat. `onNews` runs when something happened in the clan, so the screen can catch up. */
export function ClanChat({ clan, onNews }: { clan: ClanView; onNews: () => void }) {
  const [messages, setMessages] = useState<ClanMessage[] | null>(null);
  const [older, setOlder] = useState<ClanMessage[]>([]);
  const [more, setMore] = useState(false);
  const [text, setText] = useState("");
  const [tray, setTray] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [picked, setPicked] = useState<ClanMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const newest = useRef(0);
  const newestNews = useRef<number | null>(null);

  const load = useCallback(async () => {
    const page = await loadClanChat(clan.id).catch(() => undefined);
    if (page === undefined) return;
    if (page === null) return onNews();
    setMessages(page.messages);
    setMore((m) => (newest.current === 0 ? page.more : m));
    const news = page.messages.findLast((m) => m.kind === "news")?.id ?? 0;
    if (newestNews.current !== null && news > newestNews.current) onNews();
    newestNews.current = news;
    const last = page.messages.at(-1)?.id ?? 0;
    if (last > newest.current) {
      newest.current = last;
      requestAnimationFrame(() => bottom.current?.scrollIntoView({ block: "end" }));
    }
  }, [clan.id, onNews]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first page of messages
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), POLL);
    return () => clearInterval(t);
  }, [load]);

  const send = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setSending(true);
    setNote(null);
    const r = await action().catch(() => ({ ok: false, error: "Couldn't send. Try again." }));
    setSending(false);
    setError(r.ok ? null : (r.error ?? null));
    await load();
    return r.ok;
  };

  const first = messages?.[0]?.id ?? 0;
  const all = messages && [...older.filter((m) => m.id < first), ...messages];

  return (
    <div className="flex flex-col" style={{ minHeight: "calc(100dvh - 20rem)" }}>
      {clan.notice && (
        <p className="border-b border-hairline py-3 text-caption">
          <span className="font-semibold">Notice: </span>{clan.notice}
        </p>
      )}
      {!all && <div className="flex-1" />}
      {all && (
        <ol className="flex flex-1 flex-col gap-2 py-4" aria-live="polite">
          {more && (
            <li className="text-center">
              <button
                type="button"
                className="py-2 text-caption font-medium text-text-secondary underline underline-offset-2"
                onClick={async () => {
                  const page = await loadClanChat(clan.id, all[0]?.id).catch(() => null);
                  if (!page) return;
                  setOlder([...page.messages, ...all]);
                  setMore(page.more);
                }}
              >
                Earlier messages
              </button>
            </li>
          )}
          {all.map((m, i) => <Message key={m.id} m={m} named={all[i - 1]?.userId !== m.userId || all[i - 1]?.kind === "news"} onPick={() => setPicked(m)} />)}
          <div ref={bottom} className="scroll-mb-40" />
        </ol>
      )}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-5 border-t border-hairline bg-bg/95 px-5 pt-2 pb-3 backdrop-blur-xl">
        {tray && <EmoteTray disabled={sending} onPick={async (id) => { if (await send(() => sendClanMessage(clan.id, "emote", id))) setTray(false); }} />}
        {error && <p className="pb-2 text-caption text-loss" role="alert">{error}</p>}
        {note && <p className="pb-2 text-caption text-text-secondary" role="status">{note}</p>}
        <form
          className="flex items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (text.trim() && (await send(() => sendClanMessage(clan.id, "text", text)))) setText("");
          }}
        >
          <button type="button" aria-label="Emotes" aria-pressed={tray} onClick={() => setTray((t) => !t)} className={`pressable grid h-11 w-11 shrink-0 place-items-center rounded-full ${tray ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong text-text-secondary"}`}>
            <Icon name="smile" size={20} />
          </button>
          <button type="button" aria-label="Share a bet" onClick={() => setSharing(true)} className="pressable grid h-11 w-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-text-secondary">
            <Icon name="ticket" size={19} />
          </button>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Message" aria-label="Message" className="h-11 min-w-0 flex-1 rounded-full border border-hairline bg-surface px-4 text-body outline-none focus:border-hairline-strong" />
          <button type="submit" aria-label="Send" disabled={sending || !text.trim()} className="pressable grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent disabled:opacity-40">
            <Icon name="send" size={18} />
          </button>
        </form>
      </div>

      {sharing && <ShareSheet onClose={() => setSharing(false)} onShare={async (id) => { setSharing(false); await send(() => shareBet(clan.id, id)); }} />}
      {picked && (
        <Sheet title={picked.mine ? "Your message" : picked.username} onClose={() => setPicked(null)}>
          <div className="mt-4 space-y-3 pb-2">
            {(picked.mine || isLeader(clan.role)) && (
              <button type="button" onClick={async () => { setPicked(null); await send(() => deleteClanMessage(picked.id)); }} className={lineButton}>Delete message</button>
            )}
            {!picked.mine && (
              <>
                <button type="button" onClick={async () => { setPicked(null); if (await send(() => reportClanMessage(picked.id))) setNote("Thanks. We'll look at this message."); }} className={lineButton}>Report message</button>
                <button type="button" onClick={async () => { setPicked(null); if (await setMuted(picked.userId!, true)) setNote(`You won't see messages from ${picked.username} any more.`); setOlder((o) => o.filter((m) => m.userId !== picked.userId)); void load(); }} className={lineButton}>
                  Mute {picked.username}
                </button>
                <button type="button" onClick={async () => { setPicked(null); if (await blockPlayer(picked.userId!).catch(() => false)) { setNote(`${picked.username} is blocked: no messages, requests or challenges from them.`); setOlder((o) => o.filter((m) => m.userId !== picked.userId)); void load(); } else setError("Couldn't block. Try again."); }} className={lineButton}>
                  Block {picked.username}
                </button>
              </>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}

function Message({ m, named, onPick }: { m: ClanMessage; named: boolean; onPick: () => void }) {
  if (m.kind === "news") return <li className="py-1 text-center text-micro text-text-tertiary">{m.username} {m.body}</li>;
  const emote = m.kind === "emote" && !m.deleted ? emoteById(m.body) : undefined;
  return (
    <li className={`max-w-[82%] ${m.mine ? "self-end" : "self-start"}`}>
      {!m.mine && named && <p className="mb-0.5 px-1 text-micro font-semibold text-text-secondary"><PlayerName name={m.username} /></p>}
      {m.bet ? (
        <SharedBet bet={m.bet} mine={m.mine} onPick={onPick} />
      ) : (
        <button
          type="button"
          disabled={m.deleted}
          onClick={onPick}
          aria-label={`${emote ? emote.label : m.body || "Message deleted"}. Options`}
          className={`block text-left whitespace-pre-wrap [overflow-wrap:anywhere] ${
            emote ? "text-[44px] leading-none" : `rounded-[20px] px-4 py-2.5 text-body ${m.deleted ? "border border-hairline text-text-tertiary" : m.mine ? "rounded-br-md bg-accent text-on-accent" : "rounded-bl-md bg-surface-raised"}`
          }`}
        >
          {m.deleted ? "Message deleted" : emote ? emote.glyph : m.body}
        </button>
      )}
    </li>
  );
}

/** A clan member's picks, with a button that puts the ones still open on your own slip. */
function SharedBet({ bet, mine, onPick }: { bet: NonNullable<ClanMessage["bet"]>; mine: boolean; onPick: () => void }) {
  const { toggle, inSlip } = useStore();
  const [now] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const open = bet.legs.flatMap((l) => {
    const f = fixtureById(l.matchId);
    if (!f || f.kickoff <= now) return [];
    const m = marketsFor(f).find((x) => x.id === l.marketId);
    const s = m?.selections.find((x) => legFor(f, m, x).selectionId === l.selectionId);
    return m && s ? [legFor(f, m, s)] : [];
  });
  return (
    <div className="min-w-[240px] rounded-[var(--radius-md)] border border-hairline-strong p-4">
      <button type="button" onClick={onPick} aria-label="Shared bet. Options" className="block w-full text-left">
        <span className="flex items-baseline justify-between text-caption text-text-secondary">
          <span>{bet.legs.length === 1 ? "Single" : `Combo of ${bet.legs.length}`}</span>
          <span className="tabular text-body font-semibold text-text">{odds(bet.odds)}</span>
        </span>
        {bet.legs.map((l) => (
          <span key={l.selectionId} className="mt-2 block">
            <span className="block text-body font-medium">{l.label}</span>
            <span className="block text-caption text-text-secondary">{l.marketName}, {l.matchLabel}</span>
          </span>
        ))}
      </button>
      {!mine && open.length > 0 && (
        copied ? (
          <Link href="/matches" className="pressable mt-3 grid h-9 w-full place-items-center rounded-full bg-accent text-caption font-semibold text-on-accent">
            On your slip. Open matches
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              open.filter((l) => !inSlip(l.selectionId)).forEach(toggle);
              setCopied(true);
            }}
            className="pressable mt-3 h-9 w-full rounded-full border border-hairline-strong text-caption font-semibold"
          >
            Add to my slip
          </button>
        )
      )}
    </div>
  );
}

function ShareSheet({ onClose, onShare }: { onClose: () => void; onShare: (id: string) => void }) {
  const { bets } = useStore();
  const list = bets.filter((b) => b.status === "open" || b.status === "won").slice(0, 15);
  return (
    <Sheet title="Share a bet" onClose={onClose}>
      <p className="mt-1 text-caption text-text-secondary">Your clan sees the picks and odds, not your stake.</p>
      {list.length === 0 && <p className="py-8 text-center text-caption text-text-secondary">You have no open or won bets to share.</p>}
      <ul className="mt-3 divide-y divide-hairline">
        {list.map((b) => (
          <li key={b.id}>
            <button type="button" onClick={() => onShare(b.id)} className="pressable flex w-full items-center gap-3 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-medium">{b.legs.map((l) => l.label).join(", ")}</span>
                <span className="text-caption text-text-secondary">{b.status === "won" ? "Won, " : ""}{b.legs[0]?.matchLabel} <LocalTime ms={b.legs[0]?.kickoff ?? 0} format="day" /></span>
              </span>
              <span className="tabular text-body font-semibold">{odds(b.totalOdds)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
