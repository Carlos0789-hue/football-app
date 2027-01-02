"use server";

import type { InviteState } from "@/lib/invite/rules";
import { loadInviter, type Inviter } from "@/lib/invite/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface InvitesData {
  me: Inviter;
  /** Friends who earned this player the reward. */
  rewarded: number;
  /** The newest friends who joined with the link. */
  friends: { username: string; state: InviteState }[];
}

/** The signed-in player's card, their invited friends and how far each one is. */
export async function loadInvites(): Promise<InvitesData | null> {
  const { data } = await (await createClient()).auth.getUser();
  const user = data.user;
  if (!user) return null;
  const admin = createAdminClient();
  const [profile, joined, paid] = await Promise.all([
    admin.from("profiles").select("username").eq("id", user.id).maybeSingle(),
    admin.from("profiles").select("id, username").eq("invited_by", user.id).order("created_at", { ascending: false }).limit(30),
    admin.from("invite_rewards").select("invitee").eq("inviter", user.id),
  ]);
  if (joined.error) throw joined.error;
  if (paid.error) throw paid.error;
  const rewarded = new Set((paid.data ?? []).map((r) => r.invitee as string));
  const friends = await Promise.all(
    (joined.data ?? []).map(async (p): Promise<InvitesData["friends"][number]> => {
      const id = p.id as string;
      const username = p.username as string;
      if (rewarded.has(id)) return { username, state: "rewarded" };
      const { count } = await admin.from("bets").select("id", { count: "exact", head: true }).eq("user_id", id).in("status", ["won", "lost"]);
      if (!count) return { username, state: "waiting" };
      // Pays friends the daily limit held back; the database checks every rule again.
      const { data: paidNow } = await admin.rpc("check_invite_reward", { p_invitee: id });
      if (paidNow === true) rewarded.add(id);
      return { username, state: paidNow === true ? "rewarded" : "checking" };
    }),
  );
  return { me: await loadInviter((profile.data?.username as string | undefined) ?? ""), rewarded: rewarded.size, friends };
}
