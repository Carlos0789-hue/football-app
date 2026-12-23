"use server";

import { BREAK_DAYS, STAKE_LIMITS } from "@/lib/limits";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";


async function currentUser() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

export async function setStakeLimit(limit: number): Promise<{ ok: true; when: "now" | "pending" } | { ok: false }> {
  const user = await currentUser();
  if (!user || !STAKE_LIMITS.includes(limit as (typeof STAKE_LIMITS)[number])) return { ok: false };
  const { data, error } = await createAdminClient().rpc("set_stake_limit", { p_user: user.id, p_limit: limit });
  if (error) return { ok: false };
  return { ok: true, when: data === "now" ? "now" : "pending" };
}

export async function takeBreak(days: number): Promise<{ ok: true; until: number } | { ok: false }> {
  const user = await currentUser();
  if (!user || !BREAK_DAYS.includes(days as (typeof BREAK_DAYS)[number])) return { ok: false };
  const { data, error } = await createAdminClient().rpc("take_break", { p_user: user.id, p_days: days });
  if (error || !data) return { ok: false };
  return { ok: true, until: Date.parse(data as string) };
}
