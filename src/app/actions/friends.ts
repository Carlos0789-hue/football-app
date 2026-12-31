"use server";

import { CLUBS } from "@/lib/data/clubs";
import { fixtureById } from "@/lib/data/fixtures";
import { isFinished, simulateResult } from "@/lib/data/simulate";
import { friendOutcome } from "@/lib/betting/friend";
import { MIN_STAKE } from "@/lib/engine/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ChallengeError =
  | "not_signed_in"
  | "unknown_match"
  | "kicked_off"
  | "unknown_user"
  | "self_challenge"
  | "stake_too_low"
  | "insufficient_funds"
  | "daily_limit"
  | "new_account_limit"
  | "on_break"
  | "not_pending"
  | "server_error";

export interface Challenge {
  id: string;
  matchId: string;
  matchLabel: string;
  kickoff: number;
  /** The side this player is on: "1" home or "2" away. */
  mySide: "1" | "2";
  mySideName: string;
  opponentName: string;
  iAmChallenger: boolean;
  stake: number;
  status: "pending" | "accepted" | "declined" | "settled" | "void";
  result: "won" | "lost" | "draw" | null;
}

async function currentUser() {
  const { data } = await (await createClient()).auth.getUser();
  return data.user;
}

function mapError(message: string): ChallengeError {
  const known: ChallengeError[] = ["kicked_off", "unknown_user", "self_challenge", "insufficient_funds", "daily_limit", "new_account_limit", "on_break", "not_pending"];
  return known.find((k) => message.includes(k)) ?? "server_error";
}

export async function createChallenge(matchId: string, opponentUsername: string, pick: "1" | "2", stake: number): Promise<{ ok: true; id: string } | { ok: false; error: ChallengeError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const f = fixtureById(matchId);
  if (!f) return { ok: false, error: "unknown_match" };
  if (f.kickoff <= Date.now()) return { ok: false, error: "kicked_off" };
  if (!Number.isInteger(stake) || stake < MIN_STAKE) return { ok: false, error: "stake_too_low" };
  if (pick !== "1" && pick !== "2") return { ok: false, error: "server_error" };
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("create_friend_bet", {
    p_challenger: user.id,
    p_opponent_username: opponentUsername,
    p_match: {
      provider_id: f.id,
      competition: f.competitionId,
      kickoff: new Date(f.kickoff).toISOString(),
      home_club: CLUBS[f.homeId].name,
      away_club: CLUBS[f.awayId].name,
      tier: f.tier,
    },
    p_pick: pick,
    p_stake: stake,
  });
  if (error) return { ok: false, error: mapError(error.message) };
  const id = data as string;
  // Friends also get the challenge as a card in their chat. Not friends yet: no chat card.
  const { data: other } = await admin.from("profiles").select("id").eq("username", opponentUsername.trim().toLowerCase()).maybeSingle();
  if (other) await admin.rpc("send_message", { p_user: user.id, p_to: other.id, p_kind: "challenge", p_body: "", p_bet: id });
  return { ok: true, id };
}

export async function respondChallenge(id: string, accept: boolean): Promise<{ ok: true } | { ok: false; error: ChallengeError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const { error } = await createAdminClient().rpc("respond_friend_bet", { p_user: user.id, p_id: id, p_accept: accept });
  return error ? { ok: false, error: mapError(error.message) } : { ok: true };
}

interface Row {
  id: string;
  challenger: string;
  opponent: string;
  challenger_pick: "1" | "2";
  stake: number;
  status: Challenge["status"];
  winner: string | null;
  matches: { provider_id: string; kickoff: string } | null;
}

/** The player's challenges. Settles finished ones and voids unanswered ones at kick-off first. */
export async function loadChallenges(): Promise<Challenge[] | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const now = Date.now();
  const fetchRows = async () => {
    const { data, error } = await admin
      .from("friend_bets")
      .select("id, challenger, opponent, challenger_pick, stake, status, winner, matches(provider_id, kickoff)")
      .or(`challenger.eq.${user.id},opponent.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []) as unknown as Row[];
  };

  let rows = await fetchRows();
  let changed = false;
  for (const r of rows) {
    const f = r.matches ? fixtureById(r.matches.provider_id) : undefined;
    if (!f) continue;
    if (r.status === "pending" && f.kickoff <= now) {
      await admin.rpc("settle_friend_bet", { p_id: r.id, p_outcome: "void" });
      changed = true;
    } else if (r.status === "accepted" && isFinished(f, now)) {
      const result = simulateResult(f);
      await admin.rpc("set_match_result", { p_provider_id: f.id, p_result: result });
      await admin.rpc("settle_friend_bet", { p_id: r.id, p_outcome: friendOutcome(result) });
      changed = true;
    }
  }
  if (changed) rows = await fetchRows();

  const others = [...new Set(rows.map((r) => (r.challenger === user.id ? r.opponent : r.challenger)))];
  const { data: names } = others.length ? await admin.from("profiles").select("id, username").in("id", others) : { data: [] };
  const nameOf = new Map((names ?? []).map((n: { id: string; username: string }) => [n.id, n.username]));

  return rows.flatMap((r) => {
    const f = r.matches ? fixtureById(r.matches.provider_id) : undefined;
    if (!f) return [];
    const iAmChallenger = r.challenger === user.id;
    const mySide: "1" | "2" = iAmChallenger ? r.challenger_pick : r.challenger_pick === "1" ? "2" : "1";
    const home = CLUBS[f.homeId];
    const away = CLUBS[f.awayId];
    const result: Challenge["result"] = r.status !== "settled" ? null : r.winner === null ? "draw" : r.winner === user.id ? "won" : "lost";
    return [
      {
        id: r.id,
        matchId: f.id,
        matchLabel: `${home.code} – ${away.code}`,
        kickoff: f.kickoff,
        mySide,
        mySideName: mySide === "1" ? home.name : away.name,
        opponentName: nameOf.get(iAmChallenger ? r.opponent : r.challenger) ?? "player",
        iAmChallenger,
        stake: r.stake,
        status: r.status,
        result,
      },
    ];
  });
}
