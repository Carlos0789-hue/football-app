"use server";

import { loadAccount } from "@/app/actions/bets";
import { loadChallenges } from "@/app/actions/friends";
import { checkDetails, checkTeamName, type CardDetails } from "@/lib/card/details";
import { standing, type Standing } from "@/lib/card/ranks";
import { JERSEYS, offerFor, SHOP, type Offer, type Reached, type Slot } from "@/lib/card/shop";
import { cardStats, START_SCORE, startStats, STYLES, type CardEvent, type StyleId } from "@/lib/card/stats";
import { levelFor } from "@/lib/progress/levels";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface Look {
  jersey: string;
  logo: string;
}

export interface Team extends Look {
  id: string;
  name: string;
}

export interface MyCard extends CardDetails, Look {
  style: StyleId;
  stats: number[];
  bars: number[];
  standing: Standing;
  /** The player's own teams; the card wears the active one's kit. */
  teams: Team[];
  activeTeam: string;
  owned: string[];
  /** Rank, level and finished tasks, which unlock items. */
  reached: Reached;
  balance: number;
}

/** The part of the card the home screen shows. */
export type CardSummary = CardDetails & Look & { standing: Standing };

export type CardResult = { ok: true } | { ok: false; error: string };

type Admin = ReturnType<typeof createAdminClient>;

const FAILED = "Something went wrong. Try again.";
const SIGNED_OUT = "Your session ended. Sign in again.";

async function currentUser() {
  const { data } = await (await createClient()).auth.getUser();
  return data.user;
}

interface CardRow {
  style: StyleId;
  shirt_name: string;
  shirt_number: number;
  stats: number[];
  score: number;
  active_team: string | null;
}

async function readCard(admin: Admin, userId: string) {
  const [card, teams] = await Promise.all([
    admin.from("player_cards").select("style, shirt_name, shirt_number, stats, score, active_team").eq("user_id", userId).maybeSingle(),
    admin.from("teams").select("id, name, jersey, logo").eq("owner", userId).order("created_at").order("id"),
  ]);
  if (card.error) throw card.error;
  if (teams.error) throw teams.error;
  if (!card.data) return null;
  const row = card.data as CardRow;
  const list = (teams.data ?? []) as Team[];
  const team = list.find((t) => t.id === row.active_team) ?? list[0];
  if (!team) throw new Error("card without a team");
  return { row, teams: list, team };
}

async function readStanding(admin: Admin, userId: string, score: number): Promise<Standing> {
  const { data, error } = await admin.rpc("card_standing", { p_user: userId });
  if (error) throw error;
  const s = (data as { place: number; total: number }[])[0];
  return standing(Number(s.place), Number(s.total), score > START_SCORE);
}

/** Rank, level and finished daily tasks: what a player's shop items depend on. */
async function readReached(admin: Admin, userId: string, rank: number): Promise<Reached> {
  const [profile, tasks] = await Promise.all([
    admin.from("profiles").select("xp, xp_bonus").eq("id", userId).maybeSingle(),
    admin.from("task_claims").select("task", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  if (profile.error) throw profile.error;
  if (tasks.error) throw tasks.error;
  const p = profile.data as { xp: number; xp_bonus: number } | null;
  return { rank, level: levelFor((p?.xp ?? 0) + (p?.xp_bonus ?? 0)).level, tasks: tasks.count ?? 0 };
}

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

/** A player's settled bets and friend bets, as the stats engine reads them. */
async function readEvents(admin: Admin, userId: string): Promise<CardEvent[]> {
  const [bets, friends] = await Promise.all([
    readAll<{ status: string; total_odds: number; placed_at: string; bet_legs: { kickoff: string | null; verdict: string | null; odds: number }[] }>((from, to) =>
      admin.from("bets").select("status, total_odds, placed_at, bet_legs(kickoff, verdict, odds)").eq("user_id", userId).neq("status", "open").order("placed_at").order("id").range(from, to),
    ),
    readAll<{ challenger: string; opponent: string; status: string; winner: string | null; created_at: string; matches: { kickoff: string } | null }>((from, to) =>
      admin
        .from("friend_bets")
        .select("challenger, opponent, status, winner, created_at, matches(kickoff)")
        .or(`challenger.eq.${userId},opponent.eq.${userId}`)
        .eq("status", "settled")
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
  ]);
  return [
    ...bets.map((b): CardEvent => {
      const placedAt = Date.parse(b.placed_at);
      // Cancelled matches drop out of a combo, so they don't count as picks or odds.
      const legs = b.bet_legs.filter((l) => l.verdict !== "void");
      return {
        kind: "bet",
        result: b.status === "won" ? "won" : b.status === "lost" ? "lost" : "none",
        placedAt,
        at: Math.max(placedAt, ...b.bet_legs.map((l) => (l.kickoff ? Date.parse(l.kickoff) : 0))),
        odds: legs.reduce((p, l) => p * Number(l.odds), 1),
        legs: legs.length,
      };
    }),
    ...friends.map((f): CardEvent => {
      const placedAt = Date.parse(f.created_at);
      return {
        kind: "friend",
        result: f.winner === null ? "none" : f.winner === userId ? "won" : "lost",
        placedAt,
        at: f.matches ? Date.parse(f.matches.kickoff) : placedAt,
        odds: 2,
        legs: 1,
        opponent: f.challenger === userId ? f.opponent : f.challenger,
      };
    }),
  ];
}

/** The signed-in player's card, with stats brought up to date from their latest results. */
export async function loadCard(): Promise<{ signedIn: false } | { signedIn: true; card: MyCard | null }> {
  const user = await currentUser();
  if (!user) return { signedIn: false };
  const admin = createAdminClient();
  const found = await readCard(admin, user.id);
  if (!found) return { signedIn: true, card: null };
  const { row, teams, team } = found;

  // Settle finished matches first, so the newest results count.
  const [account] = await Promise.all([loadAccount(), loadChallenges()]);
  const now = cardStats(row.style, await readEvents(admin, user.id), Date.now());
  const saved = await admin.rpc("save_card_stats", { p_user: user.id, p_stats: now.stats, p_score: now.score });
  if (saved.error) throw saved.error;

  const [place, items] = await Promise.all([readStanding(admin, user.id, now.score), admin.from("card_items").select("item").eq("user_id", user.id)]);
  if (items.error) throw items.error;
  return {
    signedIn: true,
    card: {
      style: row.style,
      shirtName: row.shirt_name,
      shirtNumber: row.shirt_number,
      teamName: team.name,
      jersey: team.jersey,
      logo: team.logo,
      stats: now.stats,
      bars: now.bars,
      standing: place,
      teams,
      activeTeam: team.id,
      reached: await readReached(admin, user.id, place.rank),
      owned: (items.data ?? []).map((i: { item: string }) => i.item),
      balance: account.signedIn ? account.balance : 0,
    },
  };
}

/** A quick look at the card as last saved, without settling anything. */
export async function loadCardSummary(): Promise<{ signedIn: false } | { signedIn: true; card: CardSummary | null }> {
  const user = await currentUser();
  if (!user) return { signedIn: false };
  const admin = createAdminClient();
  const found = await readCard(admin, user.id);
  if (!found) return { signedIn: true, card: null };
  const { row, team } = found;
  return {
    signedIn: true,
    card: {
      shirtName: row.shirt_name,
      shirtNumber: row.shirt_number,
      teamName: team.name,
      jersey: team.jersey,
      logo: team.logo,
      standing: await readStanding(admin, user.id, Number(row.score)),
    },
  };
}

export async function createCard(style: StyleId, input: CardDetails): Promise<CardResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  if (!STYLES.some((s) => s.id === style)) return { ok: false, error: "Choose a starting style." };
  const checked = checkDetails(input);
  if (!checked.ok) return checked;
  const { shirtName, shirtNumber, teamName } = checked.details;
  const admin = createAdminClient();
  const { error } = await admin.rpc("create_player_card", {
    p_user: user.id,
    p_style: style,
    p_name: shirtName,
    p_number: shirtNumber,
    p_team: teamName,
    p_stats: startStats(style),
    p_score: START_SCORE,
  });
  // A second tap finds the card already there, which is what the player wanted.
  if (error) return error.message.includes("card_exists") ? { ok: true } : { ok: false, error: FAILED };
  await greetInviter(admin, user.id).catch(() => {});
  return { ok: true };
}

/** A new player who came through an invite asks the inviter to be friends, so the two can play at once. Runs once, with the first card. */
async function greetInviter(admin: Admin, userId: string) {
  const { data } = await admin.from("profiles").select("invited_by").eq("id", userId).maybeSingle();
  if (!data?.invited_by) return;
  const { data: inviter } = await admin.from("profiles").select("username").eq("id", data.invited_by).maybeSingle();
  if (inviter) await admin.rpc("request_friend", { p_user: userId, p_username: inviter.username });
}

export async function editCard(input: CardDetails): Promise<CardResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const checked = checkDetails(input);
  if (!checked.ok) return checked;
  const { shirtName, shirtNumber, teamName } = checked.details;
  const { error } = await createAdminClient().rpc("edit_player_card", { p_user: user.id, p_name: shirtName, p_number: shirtNumber, p_team: teamName });
  return error ? { ok: false, error: FAILED } : { ok: true };
}

/** Starts another team with its own kit. The card, stats and world rank stay the same. */
export async function addTeam(name: string): Promise<CardResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const checked = checkTeamName(name);
  if (!checked.ok) return checked;
  const { error } = await createAdminClient().rpc("add_team", { p_user: user.id, p_name: checked.name });
  if (error) return { ok: false, error: error.message.includes("team_limit") ? "You can have up to 5 teams." : FAILED };
  return { ok: true };
}

export async function switchTeam(teamId: string): Promise<CardResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const { error } = await createAdminClient().rpc("use_team", { p_user: user.id, p_team: teamId });
  return error ? { ok: false, error: FAILED } : { ok: true };
}

/** Wears an item, buying it first if needed. Price and rank are checked here, not in the browser. */
export async function wearItem(slot: Slot, itemId: string): Promise<CardResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const item = SHOP[slot]?.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: FAILED };
  const admin = createAdminClient();
  const [found, items] = await Promise.all([readCard(admin, user.id), admin.from("card_items").select("item").eq("user_id", user.id)]);
  if (!found || items.error) return { ok: false, error: FAILED };
  const { rank } = await readStanding(admin, user.id, Number(found.row.score));
  const offer = offerFor(slot, item, (items.data ?? []).map((i: { item: string }) => i.item), await readReached(admin, user.id, rank));
  if (offer.kind === "gems" || offer.kind === "locked") return { ok: false, error: "You can't wear this yet." };
  const { error } = await admin.rpc("wear_card_item", { p_user: user.id, p_slot: slot, p_item: item.id, p_price: offer.kind === "buy" ? offer.price : 0 });
  if (error) return { ok: false, error: error.message.includes("insufficient_funds") ? "You don't have enough coins." : FAILED };
  return { ok: true };
}

/** Every jersey with what the player can do with it, for the team's jersey picker. */
export async function loadJerseys(): Promise<{ id: string; offer: Offer }[]> {
  const user = await currentUser();
  if (!user) return [];
  const admin = createAdminClient();
  const [found, items] = await Promise.all([readCard(admin, user.id), admin.from("card_items").select("item").eq("user_id", user.id)]);
  if (items.error) throw items.error;
  if (!found) return [];
  const { rank } = await readStanding(admin, user.id, Number(found.row.score));
  const reached = await readReached(admin, user.id, rank);
  const owned = (items.data ?? []).map((i: { item: string }) => i.item);
  return JERSEYS.map((j) => ({ id: j.id, offer: offerFor("jersey", j, owned, reached) }));
}
