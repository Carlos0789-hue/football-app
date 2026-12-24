"use server";

import { cashOutValue, potentialReturn, settleBet, type Leg } from "@/lib/engine/bets";
import type { BetStatus } from "@/lib/engine/bets";
import type { FinalResult } from "@/lib/engine/rules";
import { CLUBS } from "@/lib/data/clubs";
import { fixtureById } from "@/lib/data/fixtures";
import { legFor } from "@/lib/data/legs";
import { marketsFor } from "@/lib/data/odds";
import { isFinished, simulateResult } from "@/lib/data/simulate";
import { priceSlip, type Pick, type SlipError } from "@/lib/betting/price-slip";
import { DAILY_BETS_FREE, DAILY_WIN_CAP } from "@/lib/limits";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ServerBetError = SlipError | "not_signed_in" | "insufficient_funds" | "daily_limit" | "on_break" | "bet_limit" | "server_error";

export interface AccountLeg {
  matchId: string;
  marketId: string;
  selectionId: string;
  label: string;
  marketName: string;
  matchLabel: string;
  kickoff: number;
  odds: number;
  verdict: "won" | "lost" | "void" | null;
}

export interface AccountBet {
  id: string;
  stake: number;
  totalOdds: number;
  potential: number;
  status: BetStatus | "cashed_out";
  payout: number;
  placedAt: number;
  legs: AccountLeg[];
  /** Coins offered for cashing out now, or null when cash out is closed. */
  cashOut: number | null;
}

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

const KNOWN_ERRORS = ["insufficient_funds", "daily_limit", "on_break", "bet_limit", "kicked_off"] as const;

export async function placeBet(picks: Pick[], stake: number): Promise<{ ok: true; id: string } | { ok: false; error: ServerBetError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const priced = priceSlip(picks, stake, Date.now());
  if ("error" in priced) return { ok: false, error: priced.error };

  const legs = priced.legs.map((l) => {
    const f = fixtureById(l.matchId)!;
    return {
      provider_id: f.id,
      competition: f.competitionId,
      kickoff: new Date(f.kickoff).toISOString(),
      home_club: CLUBS[f.homeId].name,
      away_club: CLUBS[f.awayId].name,
      tier: f.tier,
      market_id: l.marketId,
      selection_id: l.selectionId,
      rule: l.rule,
      odds: l.odds,
      label: l.label,
      market_name: l.marketName,
      match_label: l.matchLabel,
    };
  });

  const { data, error } = await createAdminClient().rpc("place_bet", {
    p_user: user.id,
    p_stake: stake,
    p_total_odds: priced.totalOdds,
    p_max_win: priced.maxWin,
    p_legs: legs,
  });
  if (error) {
    const known = KNOWN_ERRORS.find((k) => error.message.includes(k));
    return { ok: false, error: known ?? "server_error" };
  }
  return { ok: true, id: data as string };
}

interface Row {
  id: string;
  stake: number;
  total_odds: number;
  max_win: number;
  status: AccountBet["status"];
  payout: number | null;
  placed_at: string;
  bet_legs: {
    market_id: string;
    selection_id: string;
    rule: Leg["rule"];
    odds: number;
    label: string | null;
    market_name: string | null;
    match_label: string | null;
    kickoff: string | null;
    verdict: AccountLeg["verdict"];
    matches: { provider_id: string; tier: Leg["tier"] } | null;
  }[];
}

/** Win probability of a leg before kick-off, from the pricing model. */
function preMatchProb(leg: Leg): number {
  const f = fixtureById(leg.matchId);
  if (!f) return 0;
  const m = marketsFor(f).find((x) => x.id === leg.marketId);
  const s = m?.selections.find((x) => legFor(f, m, x).selectionId === leg.selectionId);
  return s?.prob ?? 0;
}

/**
 * The signed-in player's balance and bets. Settles any open bet whose matches
 * have finished first, so results show up the moment a player looks.
 */
export async function loadAccount(): Promise<{ signedIn: false } | { signedIn: true; balance: number; bets: AccountBet[]; betsToday: number; betLimit: number; wonToday: number; winCap: number }> {
  const user = await currentUser();
  if (!user) return { signedIn: false };
  const admin = createAdminClient();
  const now = Date.now();

  const fetchBets = async () => {
    const { data, error } = await admin
      .from("bets")
      .select("id, stake, total_odds, max_win, status, payout, placed_at, bet_legs(market_id, selection_id, rule, odds, label, market_name, match_label, kickoff, verdict, matches(provider_id, tier))")
      .eq("user_id", user.id)
      .order("placed_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []) as unknown as Row[];
  };

  let rows = await fetchBets();
  let settledAny = false;

  for (const r of rows.filter((x) => x.status === "open")) {
    const legs: Leg[] = r.bet_legs.map((l) => ({
      matchId: l.matches?.provider_id ?? "",
      marketId: l.market_id,
      selectionId: l.selection_id,
      rule: l.rule,
      odds: Number(l.odds),
      tier: l.matches?.tier ?? "regular",
      verdict: l.verdict ?? undefined,
    }));
    const results: Record<string, FinalResult | undefined> = {};
    for (const l of legs) {
      const f = fixtureById(l.matchId);
      if (f && isFinished(f, now)) {
        const result = simulateResult(f);
        results[l.matchId] = result;
        await admin.rpc("set_match_result", { p_provider_id: f.id, p_result: result });
      }
    }
    if (!Object.keys(results).length) continue;
    const settled = settleBet({ stake: r.stake, legs }, results);
    if (settled.result.status === "open") continue;
    await admin.rpc("settle_bet", {
      p_bet: r.id,
      p_status: settled.result.status,
      p_payout: settled.result.payout,
      p_verdicts: settled.legs.map((l) => ({ provider_id: l.matchId, market_id: l.marketId, verdict: l.verdict ?? null })),
    });
    settledAny = true;
  }
  if (settledAny) {
    rows = await fetchBets();
    // An invited player becoming active pays their inviter once (database checks the rules).
    await admin.rpc("check_invite_reward", { p_invitee: user.id });
  }

  const { data: wallet } = await admin.from("wallets").select("balance").eq("user_id", user.id).maybeSingle();

  const bets: AccountBet[] = rows.map((r) => {
    const legs: AccountLeg[] = r.bet_legs.map((l) => ({
      matchId: l.matches?.provider_id ?? "",
      marketId: l.market_id,
      selectionId: l.selection_id,
      label: l.label ?? l.selection_id,
      marketName: l.market_name ?? "",
      matchLabel: l.match_label ?? "",
      kickoff: l.kickoff ? Date.parse(l.kickoff) : 0,
      odds: Number(l.odds),
      verdict: l.verdict,
    }));
    const engineLegs: Leg[] = r.bet_legs.map((l) => ({
      matchId: l.matches?.provider_id ?? "",
      marketId: l.market_id,
      selectionId: l.selection_id,
      rule: l.rule,
      odds: Number(l.odds),
      tier: l.matches?.tier ?? "regular",
    }));
    const notStarted = legs.every((l) => l.kickoff > now);
    return {
      id: r.id,
      stake: r.stake,
      totalOdds: Number(r.total_odds),
      potential: potentialReturn({ stake: r.stake, legs: engineLegs }),
      status: r.status,
      payout: r.payout ?? 0,
      placedAt: Date.parse(r.placed_at),
      legs,
      cashOut: r.status === "open" && notStarted ? cashOutValue({ stake: r.stake, legs: engineLegs }, preMatchProb) : null,
    };
  });

  const [{ data: allowance }, { data: wins }] = await Promise.all([
    admin.rpc("bet_allowance", { p_user: user.id }),
    admin.rpc("win_allowance", { p_user: user.id }),
  ]);
  const a = (allowance as { used: number; bet_limit: number }[] | null)?.[0];
  const w = (wins as { won_today: number; win_cap: number }[] | null)?.[0];
  return {
    signedIn: true,
    balance: wallet?.balance ?? 0,
    bets,
    betsToday: a?.used ?? 0,
    betLimit: a?.bet_limit ?? DAILY_BETS_FREE,
    wonToday: w?.won_today ?? 0,
    winCap: w?.win_cap ?? DAILY_WIN_CAP,
  };
}

/** Cash out an open bet before kick-off at the value the server works out now. */
export async function cashOut(betId: string): Promise<{ ok: true; amount: number } | { ok: false; error: "not_signed_in" | "closed" | "server_error" }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const admin = createAdminClient();
  const { data: r } = await admin
    .from("bets")
    .select("id, stake, status, bet_legs(market_id, selection_id, rule, odds, kickoff, matches(provider_id, tier))")
    .eq("id", betId)
    .eq("user_id", user.id)
    .maybeSingle();
  const row = r as unknown as { stake: number; status: string; bet_legs: Row["bet_legs"] } | null;
  if (!row || row.status !== "open") return { ok: false, error: "closed" };
  const now = Date.now();
  if (row.bet_legs.some((l) => !l.kickoff || Date.parse(l.kickoff) <= now)) return { ok: false, error: "closed" };
  const legs: Leg[] = row.bet_legs.map((l) => ({
    matchId: l.matches?.provider_id ?? "",
    marketId: l.market_id,
    selectionId: l.selection_id,
    rule: l.rule,
    odds: Number(l.odds),
    tier: l.matches?.tier ?? "regular",
  }));
  const amount = cashOutValue({ stake: row.stake, legs }, preMatchProb);
  const { data, error } = await admin.rpc("cash_out", { p_user: user.id, p_bet: betId, p_amount: amount });
  if (error) return { ok: false, error: "server_error" };
  return data ? { ok: true, amount } : { ok: false, error: "closed" };
}
