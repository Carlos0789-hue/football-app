"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { coins, odds } from "@/lib/format";
import { useStore, type BetView } from "@/state/store";
import { Challenges } from "./Challenges";
import { Icon } from "./icons";
import { LocalTime } from "./LocalTime";
import { useShareInvite } from "./invite/useShareInvite";

export function MyBets() {
  const { bets, ready } = useStore();
  const [tab, setTab] = useState<"open" | "settled" | "friends">("open");
  useEffect(() => {
    // Deep link from Home: /bets?tab=friends
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get("tab") === "friends") setTab("friends");
  }, []);
  const list = bets.filter((b) => (tab === "open" ? b.status === "open" : b.status !== "open"));
  return (
    <div className="mx-auto max-w-[560px] px-5 pt-4">
      <div role="tablist" className="grid grid-cols-3 rounded-full bg-surface p-1">
        {(["open", "settled", "friends"] as const).map((t) => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-9 rounded-full text-caption font-semibold capitalize transition-colors ${tab === t ? "bg-accent text-on-accent" : "text-text-secondary"}`}>
            {t}
          </button>
        ))}
      </div>
      {tab === "friends" && <Challenges />}
      {tab !== "friends" && ready && list.length === 0 && (
        <div className="py-20 text-center">
          <p className="text-title font-semibold">{tab === "open" ? "No open bets" : "Nothing settled yet"}</p>
          <p className="mt-1 text-caption text-text-secondary">Pick a match and tap a price to start a slip.</p>
          <Link href="/matches" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
            Browse matches
          </Link>
        </div>
      )}
      <ul className="mt-4 space-y-3">
        {tab !== "friends" && list.map((b) => (
          <BetCard key={b.id} b={b} />
        ))}
      </ul>
    </div>
  );
}

function BetCard({ b }: { b: BetView }) {
  const { cashOut, mode } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = { open: "Open", won: "Won", lost: "Lost", void: "Void", cashed_out: "Cashed out" }[b.status];
  const tone = b.status === "won" || b.status === "cashed_out" ? "text-win" : b.status === "lost" ? "text-loss" : "text-text-secondary";
  return (
    <li className="animate-rise rounded-[var(--radius-md)] border border-hairline p-4">
      <div className="flex items-center justify-between text-caption">
        <span className="font-semibold">{b.legs.length === 1 ? "Single" : `Combo · ${b.legs.length} picks`}</span>
        <span className={`font-semibold ${tone}`}>{status}</span>
      </div>
      <ul className="mt-3 space-y-2.5">
        {b.legs.map((l) => (
          <li key={l.selectionId} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 truncate text-body font-medium">
                {l.verdict && <span className={`h-2 w-2 shrink-0 rounded-full ${l.verdict === "won" ? "bg-win" : l.verdict === "lost" ? "bg-loss" : "bg-text-tertiary"}`} aria-label={l.verdict} />}
                {l.label}
              </p>
              <p className="truncate text-caption text-text-secondary">
                {l.marketName} · {l.matchLabel} · <LocalTime ms={l.kickoff} format="dayTime" />
              </p>
            </div>
            <span className="tabular text-body font-semibold">{odds(l.odds)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 grid grid-cols-3 border-t border-hairline pt-3 text-caption">
        <div>
          <dt className="text-text-tertiary">Stake</dt>
          <dd className="tabular font-semibold">{coins(b.stake)}</dd>
        </div>
        <div>
          <dt className="text-text-tertiary">Odds</dt>
          <dd className="tabular font-semibold">{odds(b.totalOdds)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-text-tertiary">{b.status === "open" ? "To return" : "Returned"}</dt>
          <dd className="tabular font-semibold">{coins(b.status === "open" ? b.potential : b.payout)}</dd>
        </div>
      </dl>
      {b.status === "won" && mode === "account" && <ShareWin b={b} />}
      {b.cashOut !== null && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (!confirm) return setConfirm(true);
            setBusy(true);
            await cashOut(b.id);
            setBusy(false);
            setConfirm(false);
          }}
          className={`pressable mt-3 h-11 w-full rounded-full text-body font-semibold transition-colors ${confirm ? "border border-transparent bg-accent text-on-accent" : "border border-hairline-strong"}`}
        >
          {busy ? "Cashing out…" : confirm ? `Confirm cash out · ${coins(b.cashOut)}` : `Cash out ${coins(b.cashOut)}`}
        </button>
      )}
    </li>
  );
}

/** A win is the moment to call out a friend. The text names the call, never an amount. */
function ShareWin({ b }: { b: BetView }) {
  const { share, note } = useShareInvite();
  const call = b.legs.length === 1 ? `${b.legs[0].label} in ${b.legs[0].matchLabel}` : `${b.legs.length} picks in one combo`;
  return (
    <button type="button" onClick={() => void share(`Called it on Futero: ${call}, at ${odds(b.totalOdds)}. Think you know football better?`)} className="pressable mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-hairline-strong text-body font-semibold">
      <Icon name="send" size={17} /> {note ?? "Show your friends"}
    </button>
  );
}
