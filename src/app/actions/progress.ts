"use server";

import { dayKey } from "@/lib/data/legs";
import { levelFor } from "@/lib/progress/levels";
import { dailyTasks, taskById, type TaskBet } from "@/lib/progress/tasks";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface TaskView {
  id: string;
  title: string;
  coins: number;
  xp: number;
  progress: number;
  target: number;
  claimed: boolean;
}

export interface Progress {
  xp: number;
  level: number;
  into: number;
  need: number;
  /** Coins from level rewards paid during this load (shown once). */
  levelCoins: number;
  day: string;
  tasks: TaskView[];
}

async function currentUser() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

/** Reads today's tasks with progress and claims, and the player's XP and level. */
async function readProgress(userId: string, levelCoins: number): Promise<Progress> {
  const admin = createAdminClient();
  const now = Date.now();
  const day = dayKey(now);
  const since = new Date(now - 2 * 86_400_000).toISOString();

  const [bets, challenges, claims, profile] = await Promise.all([
    admin
      .from("bets")
      .select("stake, total_odds, status, placed_at, settled_at, bet_legs(matches(tier))")
      .eq("user_id", userId)
      .or(`placed_at.gte.${since},settled_at.gte.${since}`)
      .limit(300),
    admin.from("friend_bets").select("created_at").eq("challenger", userId).gte("created_at", since),
    admin.from("task_claims").select("task").eq("user_id", userId).eq("day", day),
    admin.from("profiles").select("xp, xp_bonus").eq("id", userId).maybeSingle(),
  ]);

  type BetRow = { stake: number; total_odds: number; status: string; placed_at: string; settled_at: string | null; bet_legs: { matches: { tier: string } | null }[] };
  const taskBets: TaskBet[] = ((bets.data ?? []) as unknown as BetRow[]).map((b) => ({
    stake: b.stake,
    odds: Number(b.total_odds),
    legs: b.bet_legs.map((l) => ({ tier: l.matches?.tier ?? "regular" })),
    placedDay: dayKey(Date.parse(b.placed_at)),
    settledDay: b.settled_at ? dayKey(Date.parse(b.settled_at)) : null,
    won: b.status === "won",
  }));
  const ctx = {
    day,
    bets: taskBets,
    challengesToday: (challenges.data ?? []).filter((c) => dayKey(Date.parse(c.created_at as string)) === day).length,
  };
  const claimed = new Set((claims.data ?? []).map((c) => c.task as string));
  // Club bonus XP speeds up levels; level coin rewards follow regular XP (paid in the database).
  const p = profile.data as { xp: number; xp_bonus?: number } | null;
  const xp = (p?.xp ?? 0) + (p?.xp_bonus ?? 0);
  return {
    xp,
    ...levelFor(xp),
    levelCoins,
    day,
    tasks: dailyTasks(day).map((t) => ({
      id: t.id,
      title: t.title,
      coins: t.coins,
      xp: t.xp,
      target: t.target,
      progress: Math.min(t.target, t.progress(ctx)),
      claimed: claimed.has(t.id),
    })),
  };
}

export async function loadProgress(): Promise<Progress | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("sync_progress", { p_user: user.id });
  if (error) return null;
  const row = (data as { xp: number; level: number; paid: number }[] | null)?.[0];
  return readProgress(user.id, row?.paid ?? 0);
}

export type ClaimError = "not_signed_in" | "not_done" | "already_claimed" | "server_error";

export async function claimTask(taskId: string): Promise<{ ok: true; progress: Progress } | { ok: false; error: ClaimError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const before = await readProgress(user.id, 0);
  const task = before.tasks.find((t) => t.id === taskId);
  const def = taskById(taskId);
  if (!task || !def) return { ok: false, error: "not_done" };
  if (task.claimed) return { ok: false, error: "already_claimed" };
  if (task.progress < task.target) return { ok: false, error: "not_done" };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("claim_task", { p_user: user.id, p_day: before.day, p_task: def.id, p_coins: def.coins, p_xp: def.xp });
  if (error) return { ok: false, error: "server_error" };
  if (data === false) return { ok: false, error: "already_claimed" };
  const after = await readProgress(user.id, 0);
  // Level rewards were paid inside claim_task; report them for the toast.
  const { data: paid } = await admin.from("level_rewards").select("amount").eq("user_id", user.id).gte("paid_at", new Date(Date.now() - 60_000).toISOString());
  const levelCoins = (paid ?? []).reduce((s, r) => s + (r.amount as number), 0);
  return { ok: true, progress: { ...after, levelCoins } };
}
