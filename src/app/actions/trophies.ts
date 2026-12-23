"use server";

import { loadAccount } from "@/app/actions/bets";
import { loadChallenges } from "@/app/actions/friends";
import { CAREER_TROPHIES, SEASON_TROPHIES, type CareerId, type SeasonId } from "@/lib/trophies/catalog";
import { careerProgress, type BetResult, type FriendWin } from "@/lib/trophies/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface CareerItem {
  id: CareerId;
  wonAt: number | null;
  /** Only in a player's own cabinet; friends see what was won, not how close. */
  progress: number | null;
  /** Won since the player last opened the cabinet. */
  fresh: boolean;
}

export interface SeasonItem {
  id: SeasonId;
  /** Seasons it was won in, newest first, like "2027-01". */
  seasons: string[];
}

export interface CabinetData {
  mine: boolean;
  name: string;
  career: CareerItem[];
  seasons: SeasonItem[];
}

export type CabinetResult = { state: "ok"; cabinet: CabinetData } | { state: "signed_out" | "unknown_user" | "not_friends" };

type Admin = ReturnType<typeof createAdminClient>;

const PAGE = 1_000;

/** Reads every row of a query; the database returns at most 1,000 at a time. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE) return rows;
  }
}

/** Friends are players who have taken on a friend bet with each other. */
async function areFriends(admin: Admin, a: string, b: string): Promise<boolean> {
  const { data, error } = await admin
    .from("friend_bets")
    .select("id")
    .or(`and(challenger.eq.${a},opponent.eq.${b}),and(challenger.eq.${b},opponent.eq.${a})`)
    .in("status", ["accepted", "settled"])
    .limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

interface BetRow {
  status: BetResult["status"];
  stake: number;
  payout: number | null;
  placed_at: string;
  bet_legs: { market_id: string; kickoff: string | null; verdict: string | null; odds: number; matches: { provider_id: string; competition: string; tier: string } | null }[];
}

async function readResults(admin: Admin, userId: string): Promise<{ bets: BetResult[]; friendWins: FriendWin[] }> {
  const [bets, wins] = await Promise.all([
    readAll<BetRow>((from, to) =>
      admin
        .from("bets")
        .select("status, stake, payout, placed_at, bet_legs(market_id, kickoff, verdict, odds, matches(provider_id, competition, tier))")
        .eq("user_id", userId)
        .neq("status", "open")
        .order("placed_at")
        .order("id")
        .range(from, to),
    ),
    readAll<{ challenger: string; opponent: string; created_at: string; matches: { kickoff: string } | null }>((from, to) =>
      admin
        .from("friend_bets")
        .select("challenger, opponent, created_at, matches(kickoff)")
        .eq("winner", userId)
        .eq("status", "settled")
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
  ]);
  return {
    bets: bets.map((b) => {
      const placedAt = Date.parse(b.placed_at);
      return {
        status: b.status,
        stake: b.stake,
        payout: b.payout ?? 0,
        placedAt,
        at: Math.max(placedAt, ...b.bet_legs.map((l) => (l.kickoff ? Date.parse(l.kickoff) : 0))),
        legs: b.bet_legs
          .filter((l) => l.verdict !== "void")
          .map((l) => ({
            matchId: l.matches?.provider_id ?? "",
            marketId: l.market_id,
            competition: l.matches?.competition ?? "",
            tier: l.matches?.tier ?? "regular",
            odds: Number(l.odds),
          })),
      };
    }),
    friendWins: wins.map((w) => ({
      opponent: w.challenger === userId ? w.opponent : w.challenger,
      at: Date.parse(w.matches?.kickoff ?? w.created_at),
    })),
  };
}

/** A player's trophy cabinet: the signed-in player's own, or a friend's by username. */
export async function loadCabinet(username?: string): Promise<CabinetResult> {
  const { data: auth } = await (await createClient()).auth.getUser();
  const viewer = auth.user;
  if (!viewer) return { state: "signed_out" };
  const admin = createAdminClient();

  const lookup = admin.from("profiles").select("id, username, display_name");
  const { data: owner, error: ownerError } = await (username === undefined ? lookup.eq("id", viewer.id) : lookup.eq("username", username.toLowerCase())).maybeSingle();
  if (ownerError) throw ownerError;
  if (!owner) return { state: "unknown_user" };
  const mine = owner.id === viewer.id;
  if (!mine && !(await areFriends(admin, viewer.id, owner.id))) return { state: "not_friends" };

  // Settle finished matches first, so the newest results count.
  if (mine) await Promise.all([loadAccount(), loadChallenges()]);

  const [{ bets, friendWins }, saved] = await Promise.all([
    readResults(admin, owner.id),
    readAll<{ trophy: string; season: string; won_at: string }>((from, to) =>
      admin.from("trophies").select("trophy, season, won_at").eq("user_id", owner.id).order("trophy").order("season", { ascending: false }).range(from, to),
    ),
  ]);
  const savedAt = new Map(saved.filter((s) => !s.season).map((s) => [s.trophy, Date.parse(s.won_at)]));
  const progress = careerProgress(bets, friendWins, Date.now());

  // A won trophy is written down once and stays, whatever happens to the bets later.
  // Only the owner's own visit saves, so "New" is still there when they look.
  const fresh = CAREER_TROPHIES.filter((t) => progress[t.id].wonAt !== null && !savedAt.has(t.id)).map((t) => t.id);
  if (mine && fresh.length) {
    const { error } = await admin.from("trophies").upsert(
      fresh.map((id) => ({ user_id: owner.id, trophy: id, won_at: new Date(progress[id].wonAt!).toISOString() })),
      { onConflict: "user_id,trophy,season", ignoreDuplicates: true },
    );
    if (error) throw error;
  }

  return {
    state: "ok",
    cabinet: {
      mine,
      name: owner.display_name,
      career: CAREER_TROPHIES.map((t) => ({
        id: t.id,
        wonAt: savedAt.get(t.id) ?? progress[t.id].wonAt,
        progress: mine ? progress[t.id].value : null,
        fresh: mine && fresh.includes(t.id),
      })),
      seasons: SEASON_TROPHIES.map((t) => ({ id: t.id, seasons: saved.filter((s) => s.trophy === t.id).map((s) => s.season) })),
    },
  };
}
