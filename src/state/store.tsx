"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cashOutValue, potentialReturn, settleBet, totalOdds, validateBet, type BetError, type Leg } from "@/lib/engine/bets";
import { balance as ledgerBalance, canStake, type Entry, type WalletError } from "@/lib/engine/wallet";
import type { FinalResult } from "@/lib/engine/rules";
import { fixtureById } from "@/lib/data/fixtures";
import { legFor } from "@/lib/data/legs";
import { marketsFor } from "@/lib/data/odds";
import { isFinished, simulateResult } from "@/lib/data/simulate";
import { createClient } from "@/lib/supabase/client";
import { DAILY_BETS_FREE, DAILY_WIN_CAP } from "@/lib/limits";
import { dayKey } from "@/lib/data/legs";
import { cashOut as serverCashOut, loadAccount, placeBet as serverPlaceBet, type AccountBet, type ServerBetError } from "@/app/actions/bets";

/**
 * App state. Signed-in players bet against their real account in the database
 * (the server re-prices and checks every bet). Signed-out visitors get a
 * practice wallet in the browser that follows exactly the same engine rules.
 */

export interface SlipLeg extends Leg {
  marketName: string;
  label: string;
  /** "RMA – BAR" style match label for the slip. */
  matchLabel: string;
  kickoff: number;
}

/** One bet as every screen shows it, whether practice or real. */
export type BetView = AccountBet;

interface PracticeBet {
  id: string;
  stake: number;
  legs: SlipLeg[];
  placedAt: number;
  status: BetView["status"];
  payout: number;
}

interface Practice {
  entries: Entry[];
  bets: PracticeBet[];
}

const KEY = "futero.practice.v2";
const SLIP_KEY = "futero.slip.v1";

function freshPractice(): Practice {
  return { entries: [{ id: "welcome", kind: "welcome", amount: 1_000, at: Date.now() }], bets: [] };
}

export type PlaceError = BetError | WalletError | ServerBetError | "kicked_off";
export type Mode = "loading" | "practice" | "account";

interface Store {
  mode: Mode;
  ready: boolean;
  balance: number;
  /** Bets placed today and today's limit. */
  betsToday: number;
  betLimit: number;
  /** Coins won today from bets, and the daily cap. */
  wonToday: number;
  winCap: number;
  slip: SlipLeg[];
  bets: BetView[];
  inSlip: (selectionId: string) => boolean;
  toggle: (leg: SlipLeg) => void;
  remove: (selectionId: string) => void;
  clearSlip: () => void;
  place: (stake: number) => Promise<PlaceError | { stake: number; legs: SlipLeg[]; potential: number }>;
  cashOut: (betId: string) => Promise<number | null>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

function preMatchProb(leg: Leg): number {
  const f = fixtureById(leg.matchId);
  if (!f) return 0;
  const m = marketsFor(f).find((x) => x.id === leg.marketId);
  const s = m?.selections.find((x) => legFor(f, m, x).selectionId === leg.selectionId);
  return s?.prob ?? 0;
}

/** Settle practice bets whose matches have finished, using practice results. */
function settlePractice(p: Practice, now: number): Practice {
  let changed = false;
  const entries = [...p.entries];
  const bets = p.bets.map((b) => {
    if (b.status !== "open") return b;
    const results: Record<string, FinalResult | undefined> = {};
    for (const l of b.legs) {
      const f = fixtureById(l.matchId);
      if (f && isFinished(f, now)) results[l.matchId] = simulateResult(f);
    }
    const s = settleBet({ stake: b.stake, legs: b.legs }, results);
    if (s.result.status === "open") return b;
    changed = true;
    if (s.result.payout > 0 && !entries.some((e) => e.kind === "payout" && e.ref === b.id))
      entries.push({ id: `payout-${b.id}`, kind: "payout", amount: s.result.payout, ref: b.id, at: now });
    return { ...b, status: s.result.status, payout: s.result.payout, legs: b.legs.map((l, i) => ({ ...l, verdict: s.legs[i].verdict })) };
  });
  return changed ? { entries, bets } : p;
}

function practiceView(b: PracticeBet, now: number): BetView {
  const open = b.status === "open";
  return {
    id: b.id,
    stake: b.stake,
    totalOdds: totalOdds(b.legs),
    potential: potentialReturn({ stake: b.stake, legs: b.legs }),
    status: b.status,
    payout: b.payout,
    placedAt: b.placedAt,
    legs: b.legs.map((l) => ({ ...l, verdict: l.verdict ?? null })),
    cashOut: open && b.legs.every((l) => l.kickoff > now) ? cashOutValue({ stake: b.stake, legs: b.legs }, preMatchProb) : null,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("loading");
  const [practice, setPractice] = useState<Practice>({ entries: [], bets: [] });
  const [account, setAccount] = useState<{ balance: number; bets: AccountBet[]; betsToday: number; betLimit: number; wonToday: number; winCap: number }>({ balance: 0, bets: [], betsToday: 0, betLimit: DAILY_BETS_FREE, wonToday: 0, winCap: DAILY_WIN_CAP });
  const [slip, setSlip] = useState<SlipLeg[]>([]);
  const loaded = useRef(false);
  // A clock for cash-out windows, ticking every 30 seconds.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);

  // Firefox has no CSS for this: links and pictures must not be dragged around.
  useEffect(() => {
    const stay = (e: DragEvent) => {
      if (e.target instanceof Element && e.target.closest("a, img")) e.preventDefault();
    };
    document.addEventListener("dragstart", stay);
    return () => document.removeEventListener("dragstart", stay);
  }, []);

  const loadPractice = useCallback(() => {
    let p: Practice;
    try {
      const raw = localStorage.getItem(KEY);
      p = raw ? (JSON.parse(raw) as Practice) : freshPractice();
    } catch {
      p = freshPractice();
    }
    setPractice(settlePractice(p, Date.now()));
    setMode("practice");
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await loadAccount();
      if (r.signedIn) {
        setAccount({ balance: r.balance, bets: r.bets, betsToday: r.betsToday, betLimit: r.betLimit, wonToday: r.wonToday, winCap: r.winCap });
        setMode("account");
        return;
      }
    } catch {
      // Server unreachable or not configured: fall back to practice.
    }
    loadPractice();
  }, [loadPractice]);

  useEffect(() => {
    try {
      const s = localStorage.getItem(SLIP_KEY);
      // Restoring the saved slip can only happen after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (s) setSlip((JSON.parse(s) as SlipLeg[]).filter((l) => l.kickoff > Date.now()));
    } catch {}
    loaded.current = true;
    let sub: { unsubscribe: () => void } | undefined;
    try {
      const supabase = createClient();
      sub = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION") void refresh();
      }).data.subscription;
    } catch {
      loadPractice();
    }
    return () => sub?.unsubscribe();
  }, [refresh, loadPractice]);

  useEffect(() => {
    if (mode === "practice") localStorage.setItem(KEY, JSON.stringify(practice));
  }, [practice, mode]);
  useEffect(() => {
    if (loaded.current) localStorage.setItem(SLIP_KEY, JSON.stringify(slip));
  }, [slip]);

  const toggle = useCallback((leg: SlipLeg) => {
    setSlip((s) => {
      if (s.some((l) => l.selectionId === leg.selectionId)) return s.filter((l) => l.selectionId !== leg.selectionId);
      // One pick per match: a new pick on the same match replaces the old one.
      return [...s.filter((l) => l.matchId !== leg.matchId), leg];
    });
  }, []);
  const remove = useCallback((id: string) => setSlip((s) => s.filter((l) => l.selectionId !== id)), []);
  const clearSlip = useCallback(() => setSlip([]), []);

  const place = useCallback(
    async (stake: number) => {
      const legs = slip;
      const now = Date.now();
      const e = validateBet({ stake, legs });
      if (e) return e;
      if (legs.some((l) => l.kickoff <= now)) return "kicked_off" as const;

      if (mode === "account") {
        const r = await serverPlaceBet(
          legs.map((l) => ({ matchId: l.matchId, marketId: l.marketId, selectionId: l.selectionId })),
          stake,
        );
        if (!r.ok) return r.error;
        setSlip([]);
        void refresh();
        return { stake, legs, potential: potentialReturn({ stake, legs }) };
      }

      const w = canStake(practice.entries, stake, now);
      if (w) return w;
      if (practice.bets.filter((b) => dayKey(b.placedAt) === dayKey(now)).length >= DAILY_BETS_FREE) return "bet_limit" as const;
      const id = `practice-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      setPractice((p) => ({
        entries: [...p.entries, { id: `stake-${id}`, kind: "stake", amount: -stake, ref: id, at: now }],
        bets: [{ id, stake, legs, placedAt: now, status: "open", payout: 0 }, ...p.bets],
      }));
      setSlip([]);
      return { stake, legs, potential: potentialReturn({ stake, legs }) };
    },
    [slip, mode, practice.entries, practice.bets, refresh],
  );

  const cashOut = useCallback(
    async (betId: string) => {
      if (mode === "account") {
        const r = await serverCashOut(betId);
        void refresh();
        return r.ok ? r.amount : null;
      }
      const now = Date.now();
      const b = practice.bets.find((x) => x.id === betId);
      if (!b || b.status !== "open" || b.legs.some((l) => l.kickoff <= now)) return null;
      const amount = cashOutValue({ stake: b.stake, legs: b.legs }, preMatchProb);
      setPractice((p) => ({
        entries: [...p.entries, { id: `payout-${betId}`, kind: "payout", amount, ref: betId, at: now }],
        bets: p.bets.map((x) => (x.id === betId ? { ...x, status: "cashed_out", payout: amount } : x)),
      }));
      return amount;
    },
    [mode, practice.bets, refresh],
  );

  const value = useMemo<Store>(() => {
    const bets = mode === "account" ? account.bets : practice.bets.map((b) => practiceView(b, now));
    return {
      mode,
      ready: mode !== "loading",
      balance: mode === "account" ? account.balance : ledgerBalance(practice.entries),
      betsToday: mode === "account" ? account.betsToday : practice.bets.filter((b) => dayKey(b.placedAt) === dayKey(now)).length,
      betLimit: mode === "account" ? account.betLimit : DAILY_BETS_FREE,
      wonToday: mode === "account" ? account.wonToday : 0,
      winCap: mode === "account" ? account.winCap : DAILY_WIN_CAP,
      slip,
      bets,
      inSlip: (id) => slip.some((l) => l.selectionId === id),
      toggle,
      remove,
      clearSlip,
      place,
      cashOut,
      refresh,
    };
  }, [mode, account, practice, slip, now, toggle, remove, clearSlip, place, cashOut, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

export const PLACE_ERROR_TEXT: Record<PlaceError, string> = {
  no_legs: "Add a pick to your slip.",
  too_many_legs: "A combo can have up to 12 picks.",
  stake_too_low: "The minimum stake is 10 coins.",
  same_match_conflict: "Only one pick per match in a combo.",
  duplicate_market: "Only one pick per market.",
  boost_not_allowed: "Boosts are for a single Big Match pick.",
  insufficient_funds: "You don't have enough coins.",
  daily_limit: "That's over your daily stake limit.",
  on_break: "You're taking a break from staking. It ends on its own.",
  bet_limit: "You've used today's bets. New bets open at midnight.",
  bad_amount: "Enter a whole number of coins.",
  duplicate_payout: "This bet was already paid.",
  kicked_off: "A match in your slip has already started.",
  unknown_selection: "Those odds have changed. Remove the pick and add it again.",
  not_signed_in: "Your session ended. Sign in again.",
  server_error: "Something went wrong. Your coins are safe; try again.",
};
