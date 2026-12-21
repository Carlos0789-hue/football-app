"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { potentialReturn, validateBet, type Bet, type BetError, type BetStatus, type Leg } from "@/lib/engine/bets";
import { balance, canStake, type Entry, type WalletError } from "@/lib/engine/wallet";

/**
 * Local demo state: wallet ledger, bet slip and placed bets, kept in the
 * browser until sign-in is connected to the database. The same engine
 * functions check every stake, so the rules are identical to the real ones.
 */

export interface SlipLeg extends Leg {
  marketName: string;
  label: string;
  /** "RMA – BAR" style match label for the slip. */
  matchLabel: string;
  kickoff: number;
}

export interface PlacedBet {
  id: string;
  stake: number;
  legs: SlipLeg[];
  placedAt: number;
  status: BetStatus;
  payout: number;
  potential: number;
}

interface State {
  entries: Entry[];
  slip: SlipLeg[];
  bets: PlacedBet[];
}

const KEY = "futero.demo.v1";
const WELCOME = 1_000;

function initial(): State {
  return { entries: [{ id: "welcome", kind: "welcome", amount: WELCOME, at: Date.now() }], slip: [], bets: [] };
}

export type PlaceError = BetError | WalletError | "kicked_off";

interface Store {
  ready: boolean;
  balance: number;
  slip: SlipLeg[];
  bets: PlacedBet[];
  inSlip: (selectionId: string) => boolean;
  toggle: (leg: SlipLeg) => void;
  remove: (selectionId: string) => void;
  clearSlip: () => void;
  check: (stake: number) => PlaceError | null;
  place: (stake: number) => PlaceError | PlacedBet;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => ({ entries: [], slip: [], bets: [] }));
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    let s: State;
    try {
      const raw = localStorage.getItem(KEY);
      s = raw ? (JSON.parse(raw) as State) : initial();
    } catch {
      s = initial();
    }
    loaded.current = true;
    // Reading the browser's saved state can only happen after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(s);
    setReady(true);
  }, []);

  useEffect(() => {
    if (loaded.current) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const toggle = useCallback((leg: SlipLeg) => {
    setState((s) => {
      if (s.slip.some((l) => l.selectionId === leg.selectionId)) return { ...s, slip: s.slip.filter((l) => l.selectionId !== leg.selectionId) };
      // One pick per match: a new pick on the same match replaces the old one.
      return { ...s, slip: [...s.slip.filter((l) => l.matchId !== leg.matchId), leg] };
    });
  }, []);

  const remove = useCallback((id: string) => setState((s) => ({ ...s, slip: s.slip.filter((l) => l.selectionId !== id) })), []);
  const clearSlip = useCallback(() => setState((s) => ({ ...s, slip: [] })), []);

  const check = useCallback(
    (stake: number): PlaceError | null => {
      const bet: Bet = { stake, legs: state.slip };
      const e = validateBet(bet);
      if (e) return e;
      if (state.slip.some((l) => l.kickoff <= Date.now())) return "kicked_off";
      return canStake(state.entries, stake, Date.now());
    },
    [state],
  );

  const place = useCallback(
    (stake: number): PlaceError | PlacedBet => {
      const err = check(stake);
      if (err) return err;
      const now = Date.now();
      const id = `bet-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const placed: PlacedBet = {
        id,
        stake,
        legs: state.slip,
        placedAt: now,
        status: "open",
        payout: 0,
        potential: potentialReturn({ stake, legs: state.slip }),
      };
      setState((s) => ({
        entries: [...s.entries, { id: `stake-${id}`, kind: "stake", amount: -stake, ref: id, at: now }],
        slip: [],
        bets: [placed, ...s.bets],
      }));
      return placed;
    },
    [check, state.slip],
  );

  const value = useMemo<Store>(
    () => ({
      ready,
      balance: balance(state.entries),
      slip: state.slip,
      bets: state.bets,
      inSlip: (id) => state.slip.some((l) => l.selectionId === id),
      toggle,
      remove,
      clearSlip,
      check,
      place,
    }),
    [ready, state, toggle, remove, clearSlip, check, place],
  );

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
  bad_amount: "Enter a whole number of coins.",
  duplicate_payout: "This bet was already paid.",
  kicked_off: "A match in your slip has already started.",
};
