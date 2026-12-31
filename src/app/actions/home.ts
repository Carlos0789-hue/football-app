"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loadCardSummary, type CardSummary } from "./card";
import { unreadCount } from "./social";

export interface HomeData {
  username: string;
  gems: number;
  /** Unread messages, open friend requests and challenges waiting for an answer. */
  news: number;
  card: CardSummary | null;
  /** Friends who joined with this player's link and earned them the reward. */
  invited: number;
}

/** What only the home screen needs. Coins, bets and tasks come from the store and the progress action. */
export async function loadHome(): Promise<HomeData | null> {
  const { data } = await (await createClient()).auth.getUser();
  const user = data.user;
  if (!user) return null;
  const admin = createAdminClient();
  const [profile, gems, unread, asks, dares, card, invited] = await Promise.all([
    admin.from("profiles").select("username").eq("id", user.id).maybeSingle(),
    admin.rpc("claim_beta_gems", { p_user: user.id }),
    unreadCount().catch(() => 0),
    admin.from("friendships").select("user_a", { count: "exact", head: true }).or(`user_a.eq.${user.id},user_b.eq.${user.id}`).eq("status", "pending").neq("requested_by", user.id),
    admin.from("friend_bets").select("id", { count: "exact", head: true }).eq("opponent", user.id).eq("status", "pending"),
    loadCardSummary().catch(() => null),
    admin.from("invite_rewards").select("invitee", { count: "exact", head: true }).eq("inviter", user.id),
  ]);
  return {
    username: (profile.data?.username as string | undefined) ?? "Player",
    gems: (gems.data as number | null) ?? 0,
    news: unread + (asks.count ?? 0) + (dares.count ?? 0),
    card: card?.signedIn ? card.card : null,
    invited: invited.count ?? 0,
  };
}
