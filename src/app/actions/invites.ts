"use server";

import { INVITE_DAYS, inviteState, type InviteState } from "@/lib/invite/rules";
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
    admin.from("profiles").select("id, username, created_at").eq("invited_by", user.id).order("created_at", { ascending: false }).limit(30),
    admin.from("invite_rewards").select("invitee").eq("inviter", user.id),
  ]);
  if (joined.error) throw joined.error;
  if (paid.error) throw paid.error;
  const rewarded = new Set((paid.data ?? []).map((r) => r.invitee as string));
  const now = Date.now();
  const friends = await Promise.all(
    (joined.data ?? []).map(async (p) => {
      const at = Date.parse(p.created_at as string);
      const until = at + INVITE_DAYS * 86_400_000;
      const done = rewarded.has(p.id as string);
      // Only friends still in their first week need counting.
      const count =
        done || until <= now
          ? 0
          : ((await admin.from("bets").select("id", { count: "exact", head: true }).eq("user_id", p.id).in("status", ["won", "lost", "void", "cashed_out"]).lt("placed_at", new Date(until).toISOString())).count ?? 0);
      return { username: p.username as string, state: inviteState(at, count, done, now) };
    }),
  );
  return { me: await loadInviter((profile.data?.username as string | undefined) ?? ""), rewarded: rewarded.size, friends };
}
