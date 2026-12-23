"use server";

import { clubReward, freeReward, previousSeason, seasonOf, TIERS, tierFor, XP_PER_TIER } from "@/lib/season/pass";
import { gameweeksOfSeason, isOver } from "@/lib/squad/gameweeks";
import { refreshScores } from "@/lib/squad/settle";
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

/** Postgres and the API report a table that hasn't been created yet with these codes. */
const MISSING_TABLE = ["42P01", "PGRST205"];

/**
 * Closes last month's season once (hands out season trophies). Safe to call often.
 * A season closes only once, so it waits until the month's last gameweek is over
 * and scored; otherwise the team trophy would go to the wrong player.
 */
export async function closeLastSeason(): Promise<void> {
  try {
    const admin = createAdminClient();
    const now = Date.now();
    const season = previousSeason(seasonOf(now));
    const closed = await admin.from("seasons").select("id").eq("id", season).maybeSingle();
    if (closed.error || closed.data) return;

    const weeks = gameweeksOfSeason(season);
    let range: { p_team_from: number; p_team_to: number } | undefined;
    if (weeks) {
      if (!weeks.every((g) => isOver(g, now))) return;
      const from = weeks[0].number;
      const to = weeks[weeks.length - 1].number;
      const scored = () => admin.from("squad_gameweeks").select("gameweek").eq("final", true).gte("gameweek", from).lte("gameweek", to);
      let done = await scored();
      if (!done.error && done.data.length < weeks.length) {
        await refreshScores(admin, now);
        done = await scored();
      }
      if (done.error) {
        // Without team mode in the database, the betting trophies still go out.
        if (!MISSING_TABLE.includes(done.error.code)) return;
      } else if (done.data.length < weeks.length) return;
      else range = { p_team_from: from, p_team_to: to };
    }
    await admin.rpc("close_season", { p_season: season, ...range });
  } catch {
    // Not configured yet; the next visit tries again.
  }
}

export interface PassView {
  season: string;
  seasonXp: number;
  tier: number;
  xpPerTier: number;
  club: boolean;
  claimed: { free: number[]; club: number[] };
}

async function readPass(userId: string): Promise<PassView> {
  const admin = createAdminClient();
  const season = seasonOf(Date.now());
  const { data: start } = await admin.rpc("season_start");
  const from = new Date(start as string);
  const to = new Date(from);
  to.setUTCMonth(to.getUTCMonth() + 1);
  to.setUTCDate(to.getUTCDate() + 1); // the database caps at the season end anyway; this covers DST shifts
  const [{ data: xp }, { data: claims }, club] = await Promise.all([
    admin.rpc("season_xp", { p_user: userId, p_from: from.toISOString(), p_to: to.toISOString() }),
    admin.from("pass_claims").select("track, tier").eq("user_id", userId).eq("season", season),
    admin.rpc("has_club", { p_user: userId }).then(
      (r) => r.data === true,
      () => false,
    ),
  ]);
  const seasonXp = (xp as number | null) ?? 0;
  return {
    season,
    seasonXp,
    tier: tierFor(seasonXp),
    xpPerTier: XP_PER_TIER,
    club,
    claimed: {
      free: (claims ?? []).filter((c) => c.track === "free").map((c) => c.tier as number),
      club: (claims ?? []).filter((c) => c.track === "club").map((c) => c.tier as number),
    },
  };
}

export async function loadPass(): Promise<PassView | null> {
  const user = await currentUser();
  if (!user) return null;
  await closeLastSeason();
  return readPass(user.id);
}

export async function claimPass(track: "free" | "club", tier: number): Promise<{ ok: true; pass: PassView; coins: number } | { ok: false; error: "not_signed_in" | "not_reached" | "needs_club" | "server_error" }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  if (!Number.isInteger(tier) || tier < 1 || tier > TIERS) return { ok: false, error: "server_error" };
  const reward = track === "free" ? freeReward(tier) : clubReward(tier);
  const { error } = await createAdminClient().rpc("claim_pass_tier", { p_user: user.id, p_track: track, p_tier: tier, p_coins: reward.coins, p_item: reward.item });
  if (error) return { ok: false, error: error.message.includes("not_reached") ? "not_reached" : error.message.includes("needs_club") ? "needs_club" : "server_error" };
  return { ok: true, pass: await readPass(user.id), coins: reward.coins };
}
