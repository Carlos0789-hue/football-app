import { fixtureById } from "@/lib/data/fixtures";
import { isFinished, simulateResult } from "@/lib/data/simulate";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { friendOutcome } from "@/lib/betting/friend";
import { clanError } from "./errors";
import { housePicks, totalPoints, warBoard, warLock, warSlate, type Results, type Side, type WarPick } from "./war";

/** Server helpers behind the clan actions. Never import this from a Client Component. */
export type Admin = ReturnType<typeof createAdminClient>;
export type Done<T = null> = { ok: true; value: T } | { ok: false; error: string };

export async function currentUser() {
  try {
    const { data } = await (await createClient()).auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

/** Runs a database function for the signed-in player and turns refusals into words. */
export async function call<T = null>(fn: string, args: Record<string, unknown>): Promise<Done<T>> {
  const user = await currentUser();
  if (!user) return { ok: false, error: clanError("not_signed_in") };
  const { data, error } = await createAdminClient().rpc(fn, { p_user: user.id, ...args });
  return error ? { ok: false, error: clanError(error.message) } : { ok: true, value: data as T };
}

export const isId = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);

/** The rows of a query, or an error: a failed read must never look like an empty clan. */
export function rows<T>(r: { data: unknown; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as T[];
}

export function resultsFor(ids: string[], now: number): Results {
  const out: Results = {};
  for (const id of new Set(ids)) {
    const f = fixtureById(id);
    if (f && isFinished(f, now)) out[id] = simulateResult(f);
  }
  return out;
}

export interface WarRow {
  id: string;
  week: string;
  clan_a: string | null;
  clan_b: string | null;
  house: boolean;
  size: number | null;
  points_a: number | null;
  points_b: number | null;
  finished_at: string | null;
}

export interface PickRow extends WarPick {
  clan_id: string;
  user_id: string;
  kickoff: string;
}

/** Postgres returns odds as text or numbers depending on the driver. */
export const toPick = (p: PickRow): PickRow => ({ ...p, odds: Number(p.odds) });

export async function readPicks(admin: Admin, week: string, clans: string[]): Promise<PickRow[]> {
  // Up to 60 players with 5 picks each, well under the 1,000 rows a query returns.
  return rows<PickRow>(
    await admin.from("clan_war_picks").select("clan_id, user_id, fixture, pick, odds, home, away, kickoff").eq("week", week).in("clan_id", clans),
  ).map(toPick);
}

export interface WarPlayer {
  clan_id: string;
  user_id: string;
  slot: number;
}

/** Both sides of a started war, place by place. */
export async function readBoard(admin: Admin, war: WarRow, now: number) {
  const clans = [war.clan_a, war.clan_b].filter((c): c is string => c !== null);
  const [players, picks] = await Promise.all([
    admin.from("clan_war_players").select("clan_id, user_id, slot").eq("war_id", war.id).order("slot").then((r) => rows<WarPlayer>(r)),
    readPicks(admin, war.week, clans),
  ]);
  const slate = warSlate(war.week);
  const house = housePicks(slate);
  const results = resultsFor([...picks.map((p) => p.fixture), ...house.map((p) => p.fixture)], now);
  const size = war.size ?? 0;
  const sideOf = (clan: string | null): Side => ({
    points: players
      .filter((p) => p.clan_id === clan)
      .slice(0, size)
      .map((p) => totalPoints(picks.filter((x) => x.clan_id === clan && x.user_id === p.user_id), results)),
  });
  const b: Side = war.house ? { points: Array<number>(size).fill(totalPoints(house, results)) } : sideOf(war.clan_b);
  return { board: warBoard(sideOf(war.clan_a), b, size), players, picks, slate, results };
}

/**
 * Brings the clans' pots and wars up to date: pays finished pots, fixes line-ups at
 * the first kick-off and closes finished wars. Runs whenever a member looks; the
 * database makes sure each step happens once.
 */
export async function settleClans(admin: Admin, clanIds: string[], now: number): Promise<void> {
  if (!clanIds.length) return;
  const [pots, entries] = await Promise.all([
    admin
      .from("clan_pots")
      .select("id, matches(provider_id)")
      .in("clan_id", clanIds)
      .eq("status", "open")
      .then((r) => rows<{ id: string; matches: { provider_id: string } | null }>(r)),
    admin
      .from("clan_war_entries")
      .select("clan_id, week, clan_wars(finished_at)")
      .in("clan_id", clanIds)
      .order("week", { ascending: false })
      .limit(clanIds.length * 8)
      .then((r) => rows<{ clan_id: string; week: string; clan_wars: { finished_at: string | null } | null }>(r)),
  ]);

  for (const pot of pots) {
    const id = pot.matches?.provider_id;
    const result = id ? resultsFor([id], now)[id] : undefined;
    if (!id || !result) continue;
    await admin.rpc("set_match_result", { p_provider_id: id, p_result: result });
    const end = friendOutcome(result);
    const { error } = await admin.rpc("settle_clan_pot", { p_pot: pot.id, p_outcome: end === "void" ? null : end === "draw" ? "X" : end });
    if (error) throw new Error(error.message);
  }

  for (const e of entries.filter((x) => !x.clan_wars?.finished_at)) {
    const slate = warSlate(e.week);
    if (!slate.length || warLock(slate) > now) continue;
    const { data: warId, error } = await admin.rpc("lock_clan_war", { p_clan: e.clan_id, p_week: e.week, p_lock_at: new Date(warLock(slate)).toISOString() });
    if (error) throw new Error(error.message);
    const results = resultsFor(slate.map((f) => f.id), now);
    if (!warId || slate.some((f) => !results[f.id])) continue;
    const [war] = rows<WarRow>(await admin.from("clan_wars").select("*").eq("id", warId));
    if (!war || war.finished_at) continue;
    const { board } = await readBoard(admin, war, now);
    const done = await admin.rpc("finish_clan_war", { p_war: war.id, p_points_a: board.a, p_points_b: board.b });
    if (done.error) throw new Error(done.error.message);
  }
}

export async function namesOf(admin: Admin, ids: (string | null)[]): Promise<Map<string, string>> {
  const list = [...new Set(ids.filter((x): x is string => x !== null))];
  if (!list.length) return new Map();
  return new Map(rows<{ id: string; username: string }>(await admin.from("profiles").select("id, username").in("id", list)).map((p) => [p.id, p.username]));
}
