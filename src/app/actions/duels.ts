"use server";

import { CLUBS } from "@/lib/data/clubs";
import { fixtureById } from "@/lib/data/fixtures";
import { isFinished, simulateResult } from "@/lib/data/simulate";
import { currentSlate, outcomeOf, scorePicks, slateKey, SLATE_SIZE, type DuelPick } from "@/lib/duels/duels";
import type { FinalResult } from "@/lib/engine/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

async function currentUser() {
  try {
    const { data } = await (await createClient()).auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

export interface SlateMatch {
  id: string;
  home: string;
  away: string;
  homeCode: string;
  awayCode: string;
  kickoff: number;
}

export interface DuelView {
  id: string;
  status: "waiting" | "live" | "won" | "lost" | "draw" | "void";
  opponent: string | null;
  myScore: number | null;
  theirScore: number | null;
  matches: (SlateMatch & { mine: DuelPick; theirs: DuelPick | null; result: DuelPick | null })[];
  firstKickoff: number;
}

export interface DuelsData {
  rating: number;
  wins: number;
  losses: number;
  draws: number;
  slate: SlateMatch[];
  enteredSlate: boolean;
  duels: DuelView[];
}

const toMatch = (id: string): SlateMatch | null => {
  const f = fixtureById(id);
  if (!f) return null;
  return { id, home: CLUBS[f.homeId].name, away: CLUBS[f.awayId].name, homeCode: CLUBS[f.homeId].code, awayCode: CLUBS[f.awayId].code, kickoff: f.kickoff };
};

/** Results for finished matches (sample results until the real feed is connected). */
function resultsFor(ids: string[], now: number): Record<string, FinalResult | undefined> {
  const out: Record<string, FinalResult | undefined> = {};
  for (const id of ids) {
    const f = fixtureById(id);
    if (f && isFinished(f, now)) out[id] = simulateResult(f);
  }
  return out;
}

export async function loadDuels(): Promise<DuelsData | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const now = Date.now();
  await admin.rpc("void_stale_duel_entries");

  type Entry = { id: string; duel_id: string | null; side: "a" | "b" | null; status: "waiting" | "matched" | "void"; slate: string; picks: Record<string, DuelPick>; first_kickoff: string };
  const { data: mine } = await admin
    .from("duel_entries")
    .select("id, duel_id, side, status, slate, picks, first_kickoff")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const entries = (mine ?? []) as Entry[];
  const duelIds = entries.map((e) => e.duel_id).filter((x): x is string => !!x);

  type Other = { duel_id: string; user_id: string; picks: Record<string, DuelPick>; side: "a" | "b" };
  type Duel = { id: string; status: "open" | "settled"; score_a: number | null; score_b: number | null };
  const [{ data: others }, { data: duelRows }] = duelIds.length
    ? await Promise.all([
        admin.from("duel_entries").select("duel_id, user_id, picks, side").in("duel_id", duelIds).neq("user_id", user.id),
        admin.from("duels").select("id, status, score_a, score_b").in("id", duelIds),
      ])
    : [{ data: [] }, { data: [] }];
  const otherBy = new Map(((others ?? []) as Other[]).map((o) => [o.duel_id, o]));
  const duelBy = new Map(((duelRows ?? []) as Duel[]).map((d) => [d.id, d]));

  // Settle duels whose five matches have all finished.
  for (const e of entries) {
    const d = e.duel_id ? duelBy.get(e.duel_id) : undefined;
    const o = e.duel_id ? otherBy.get(e.duel_id) : undefined;
    if (!d || !o || d.status !== "open") continue;
    const ids = Object.keys(e.picks);
    const results = resultsFor(ids, now);
    if (ids.some((id) => !results[id])) continue;
    const mineScore = scorePicks(e.picks, results);
    const theirScore = scorePicks(o.picks, results);
    const [a, b] = e.side === "a" ? [mineScore, theirScore] : [theirScore, mineScore];
    const { data: ok } = await admin.rpc("settle_duel", { p_duel: d.id, p_score_a: a, p_score_b: b });
    if (ok) {
      duelBy.set(d.id, { ...d, status: "settled", score_a: a, score_b: b });
    }
  }

  const otherIds = [...new Set(((others ?? []) as Other[]).map((o) => o.user_id))];
  const [{ data: names }, { data: stats }] = await Promise.all([
    otherIds.length ? admin.from("profiles").select("id, username").in("id", otherIds) : Promise.resolve({ data: [] as { id: string; username: string }[] }),
    admin.from("duel_stats").select("rating, wins, losses, draws").eq("user_id", user.id).maybeSingle(),
  ]);
  const nameOf = new Map((names ?? []).map((n) => [n.id as string, n.username as string]));

  const slate = currentSlate(now);
  const key = slateKey(slate);

  const duels: DuelView[] = entries.map((e) => {
    const d = e.duel_id ? duelBy.get(e.duel_id) : undefined;
    const o = e.duel_id ? otherBy.get(e.duel_id) : undefined;
    const started = Date.parse(e.first_kickoff) <= now;
    const results = resultsFor(Object.keys(e.picks), now);
    const myScore = d?.status === "settled" ? (e.side === "a" ? d.score_a : d.score_b) : started ? scorePicks(e.picks, results) : null;
    const theirScore = d?.status === "settled" ? (e.side === "a" ? d.score_b : d.score_a) : started && o ? scorePicks(o.picks, results) : null;
    let status: DuelView["status"] = e.status === "void" ? "void" : e.status === "waiting" ? "waiting" : "live";
    if (d?.status === "settled" && myScore !== null && theirScore !== null) status = myScore > theirScore ? "won" : myScore < theirScore ? "lost" : "draw";
    return {
      id: e.id,
      status,
      opponent: o ? nameOf.get(o.user_id) ?? "player" : null,
      myScore,
      theirScore,
      firstKickoff: Date.parse(e.first_kickoff),
      matches: Object.entries(e.picks)
        .map(([id, pick]) => {
          const m = toMatch(id);
          const r = results[id];
          // The opponent's picks stay hidden until the first match kicks off.
          return m ? { ...m, mine: pick, theirs: started && o ? o.picks[id] ?? null : null, result: r ? outcomeOf(r) : null } : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x)
        .sort((a, b) => a.kickoff - b.kickoff),
    };
  });

  return {
    rating: stats?.rating ?? 0,
    wins: stats?.wins ?? 0,
    losses: stats?.losses ?? 0,
    draws: stats?.draws ?? 0,
    slate: slate.map((f) => toMatch(f.id)!),
    enteredSlate: entries.some((e) => e.slate === key),
    duels,
  };
}

export type DuelError = "not_signed_in" | "slate_changed" | "kicked_off" | "too_many" | "already_entered" | "server_error";

export async function enterDuel(picks: Record<string, DuelPick>): Promise<{ ok: true; matched: boolean } | { ok: false; error: DuelError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const now = Date.now();
  const slate = currentSlate(now);
  const ids = slate.map((f) => f.id);
  // The picks must be exactly today's five matches, so both players face the same slate.
  if (slate.length !== SLATE_SIZE || Object.keys(picks).length !== SLATE_SIZE || ids.some((id) => !["1", "X", "2"].includes(picks[id]))) {
    return { ok: false, error: "slate_changed" };
  }
  const clean = Object.fromEntries(ids.map((id) => [id, picks[id]]));
  const { data, error } = await createAdminClient().rpc("enter_duel", {
    p_user: user.id,
    p_slate: slateKey(slate),
    p_picks: clean,
    p_first_kickoff: new Date(Math.min(...slate.map((f) => f.kickoff))).toISOString(),
  });
  if (error) {
    const m = error.message;
    return { ok: false, error: m.includes("too_many") ? "too_many" : m.includes("kicked_off") ? "kicked_off" : m.includes("duplicate") ? "already_entered" : "server_error" };
  }
  return { ok: true, matched: data === "matched" };
}
