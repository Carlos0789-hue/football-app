"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ReportReason } from "@/lib/social/safety";

async function currentUser() {
  try {
    const { data } = await (await createClient()).auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

async function run(fn: string, args: Record<string, unknown>): Promise<boolean> {
  const user = await currentUser();
  if (!user) return false;
  const { error } = await createAdminClient().rpc(fn, { p_user: user.id, ...args });
  return !error;
}

export async function reportPlayer(otherId: string, reason: ReportReason): Promise<boolean> {
  return run("report_player", { p_other: otherId, p_reason: reason });
}

export async function blockPlayer(otherId: string): Promise<boolean> {
  return run("block_player", { p_other: otherId });
}

export async function unblockPlayer(otherId: string): Promise<boolean> {
  return run("unblock_player", { p_other: otherId });
}

export interface AccountInfo {
  username: string;
  blocked: { id: string; username: string }[];
}

export async function loadAccountInfo(): Promise<AccountInfo | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [{ data: me }, { data: rows }] = await Promise.all([
    admin.from("profiles").select("username").eq("id", user.id).maybeSingle(),
    admin.from("blocks").select("blocked, profiles!blocks_blocked_fkey(username)").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  if (!me) return null;
  type Row = { blocked: string; profiles: { username: string } | null };
  return { username: me.username, blocked: ((rows ?? []) as unknown as Row[]).map((r) => ({ id: r.blocked, username: r.profiles?.username ?? "player" })) };
}

/** Deletes the player's data, then the sign-in record. The username has to be typed again, because nothing brings it back. */
export async function deleteAccount(username: string): Promise<"deleted" | "wrong_name" | "failed"> {
  const user = await currentUser();
  if (!user) return "failed";
  const admin = createAdminClient();
  const { data: me } = await admin.from("profiles").select("username, deleted_at").eq("id", user.id).maybeSingle();
  // deleted_at is set when an earlier try removed the data but not the sign-in record.
  if (!me?.deleted_at && me?.username !== username.trim().toLowerCase().replace(/^@/, "")) return "wrong_name";
  const { error } = await admin.rpc("delete_account", { p_user: user.id });
  if (error) return "failed";
  const { error: authError } = await admin.auth.admin.deleteUser(user.id);
  if (authError) return "failed";
  await (await createClient()).auth.signOut({ scope: "local" }).catch(() => {});
  return "deleted";
}
