"use server";

import { loadAccount } from "@/app/actions/bets";
import { loadChallenges } from "@/app/actions/friends";
import { loadFriends } from "@/app/actions/social";
import { CLUBS } from "@/lib/data/clubs";
import { fixtureById } from "@/lib/data/fixtures";
import { levelFor } from "@/lib/progress/levels";
import { rivalsFrom } from "@/lib/social/rivals";
import { levelNeeded, MAX_OWNED, releaseValue, STAR_RATING, START_BUDGET } from "@/lib/squad/config";
import { marketFootballer, marketNow } from "@/lib/squad/form";
import { gameweek, gameweeks, isOver, lockedGameweeks, openGameweek, seasonGameweeks } from "@/lib/squad/gameweeks";
import {
  cardById,
  checkLineup,
  chemistry,
  EMPTY_LINEUP,
  isFormation,
  placeCard,
  removeCard,
  scoreLineup,
  type Card,
  type Lineup,
  type TeamScore,
} from "@/lib/squad/lineup";
import { gameweekPerformances, matchPerformances, matchPoints } from "@/lib/squad/performance";
import { tierOf, type Position, type Tier } from "@/lib/squad/players";
import { currentPromo, promo, type Promo, type PromoWay } from "@/lib/squad/promos";
import { quickPick } from "@/lib/squad/quick-pick";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** What the screens need to draw a footballer. */
export interface CardView {
  cardId: string;
  playerId: string;
  name: string;
  shortName: string;
  position: Position;
  clubId: string;
  leagueId: string;
  nation: string;
  age: number;
  rating: number;
  tier: Tier;
  /** Today's price and rating; both follow form. Special cards keep theirs. */
  price: number;
  /** Price change after the last gameweek, in percent. */
  change: number;
  special: string | null;
}

export interface OwnedCard extends CardView {
  /** Budget returned when released now, or null for special cards. */
  release: number | null;
}

export interface PromoCardView {
  card: CardView;
  way: PromoWay;
  progress: number;
  owned: boolean;
}

export interface Battle {
  id: string;
  gameweek: number;
  opponent: string;
  iChallenged: boolean;
  /** "ready" waits for the gameweek to start. */
  state: "pending" | "ready" | "live" | "won" | "lost" | "drawn";
  myPoints: number | null;
  theirPoints: number | null;
}

export interface GameweekResult {
  gameweek: number;
  final: boolean;
  /** Matches finished so far, and in total. */
  played: number;
  matches: number;
  score: TeamScore;
  lineup: Lineup;
}

export interface MySquad {
  team: { name: string; jersey: string; logo: string; colour: string };
  level: number;
  budget: number;
  coins: number;
  open: { number: number; deadline: number } | null;
  lineup: Lineup;
  chemistry: { total: number; byCard: Record<string, number> };
  cards: OwnedCard[];
  /** Newest first. */
  results: GameweekResult[];
  promo: { name: string; until: number; cards: PromoCardView[] } | null;
  battles: Battle[];
}

export type SquadState = { is: "signed-out" } | { is: "no-team" } | { is: "new"; team: MySquad["team"] } | { is: "ready"; squad: MySquad };
export type SquadResult = { ok: true } | { ok: false; error: string };

type Admin = ReturnType<typeof createAdminClient>;

const FAILED = "Something went wrong. Your coins are safe; try again.";
const SIGNED_OUT = "Your session ended. Sign in again.";
const CLOSED = "The season's last gameweek has started, so teams are locked.";
const ERRORS: Record<string, string> = {
  insufficient_funds: "You don't have enough budget and coins.",
  already_owned: "You already own this footballer.",
  squad_full: `You can own up to ${MAX_OWNED} footballers. Release one first.`,
  star_limit: `You can buy one footballer rated ${STAR_RATING} or higher per gameweek.`,
  not_owned: "You don't own this footballer any more.",
  unknown_user: "No player with that username.",
  self_challenge: "You can't challenge yourself.",
  opponent_no_squad: "They don't have a team yet. Tell them to build one.",
  already_challenged: "You two already have a battle this gameweek.",
  too_many: "You have 10 open challenges. Wait for some answers first.",
  not_pending: "This challenge is no longer open.",
};

function fail(error: { message: string }): { ok: false; error: string } {
  const known = Object.keys(ERRORS).find((k) => new RegExp(`\\b${k}\\b`).test(error.message));
  if (!known) console.error("team mode", error.message);
  return { ok: false, error: known ? ERRORS[known] : FAILED };
}

async function currentUser() {
  try {
    const { data } = await (await createClient()).auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

/** Rating, price and price change as they stand today. */
function today(c: Card) {
  const m = c.special ? undefined : marketFootballer(c.playerId, Date.now());
  return { rating: m?.rating ?? c.rating, price: m?.price ?? c.price, change: m?.change ?? 0 };
}

function view(c: Card): CardView {
  const { cardId, playerId, name, shortName, position, clubId, leagueId, nation, age, special } = c;
  const t = today(c);
  return { cardId, playerId, name, shortName, position, clubId, leagueId, nation, age, ...t, tier: tierOf(t.rating), special };
}

interface LineupRow {
  formation: string;
  starters: string[];
  bench: string[];
  captain: string | null;
}

function toLineup(r: LineupRow | null | undefined): Lineup {
  if (!r || !isFormation(r.formation)) return EMPTY_LINEUP;
  return { formation: r.formation, starters: r.starters, bench: r.bench, captain: r.captain };
}

const SCORE_REFRESH_SECONDS = 120;
const BATCH = 500;

/**
 * Brings every gameweek that isn't final up to date for all teams, and pays the
 * weekly coins once a gameweek is over. Runs when anyone opens team mode, so no
 * scheduled job is needed; the database lets one request at a time do the work.
 */
async function refreshScores(admin: Admin, now: number) {
  const locked = lockedGameweeks(now);
  if (!locked.length) return;
  const { data, error } = await admin.from("squad_gameweeks").select("gameweek").eq("final", true);
  if (error) throw error;
  const done = new Set((data ?? []).map((g: { gameweek: number }) => g.gameweek));
  for (const g of locked) {
    if (done.has(g.number)) continue;
    const claim = await admin.rpc("squad_claim_refresh", { p_gameweek: g.number, p_seconds: SCORE_REFRESH_SECONDS });
    if (claim.error) throw claim.error;
    if (!claim.data) continue;
    const over = isOver(g, now);
    const performances = gameweekPerformances(g, now);
    let after: string | null = null;
    for (;;) {
      const page: { data: unknown; error: unknown } = await admin.rpc("squad_lineups_for", { p_gameweek: g.number, p_after: after, p_limit: BATCH });
      if (page.error) throw page.error;
      const rows = (page.data ?? []) as (LineupRow & { user_id: string })[];
      if (rows.length) {
        const scores = rows.map((r) => {
          const lineup = toLineup(r);
          const score = scoreLineup(lineup, performances, over);
          return {
            user_id: r.user_id,
            points: score.points,
            coins: score.coins,
            detail: { score, lineup },
          };
        });
        const saved = await admin.rpc("squad_save_scores", { p_gameweek: g.number, p_final: over, p_scores: scores });
        if (saved.error) throw saved.error;
        after = rows[rows.length - 1].user_id;
      }
      if (rows.length < BATCH) break;
    }
    if (over) {
      const closed = await admin.rpc("squad_close_gameweek", { p_gameweek: g.number });
      if (closed.error) throw closed.error;
    }
  }
}

async function readTeam(admin: Admin, userId: string): Promise<MySquad["team"] | null> {
  const card = await admin.from("player_cards").select("active_team").eq("user_id", userId).maybeSingle();
  if (card.error) throw card.error;
  if (!card.data?.active_team) return null;
  const team = await admin.from("teams").select("name, jersey, logo, colour").eq("id", card.data.active_team).maybeSingle();
  if (team.error) throw team.error;
  return team.data as MySquad["team"] | null;
}

/** The line-up that will play in gameweek `n`: the latest one saved up to it. */
async function readLineup(admin: Admin, userId: string, n: number): Promise<Lineup> {
  const { data, error } = await admin
    .from("squad_lineups")
    .select("formation, starters, bench, captain")
    .eq("user_id", userId)
    .lte("gameweek", n)
    .order("gameweek", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return toLineup(data as LineupRow | null);
}

async function readOwned(admin: Admin, userId: string) {
  const { data, error } = await admin.from("squad_players").select("card, sellable, paid, gameweek").eq("user_id", userId);
  if (error) throw error;
  return (data ?? []) as { card: string; sellable: boolean; paid: number; gameweek: number }[];
}

async function readLevel(admin: Admin, userId: string): Promise<number> {
  const { data, error } = await admin.from("profiles").select("xp").eq("id", userId).maybeSingle();
  if (error) throw error;
  return levelFor((data?.xp as number | undefined) ?? 0).level;
}

/** How far the player is with each challenge of a promo. */
async function promoProgress(admin: Admin, userId: string, p: Promo, lineup: Lineup): Promise<Record<string, number>> {
  const from = new Date(p.from).toISOString();
  const until = new Date(p.until).toISOString();
  const [bets, friends, scores] = await Promise.all([
    admin.from("bets").select("total_odds").eq("user_id", userId).eq("status", "won").gte("settled_at", from).lt("settled_at", until).limit(200),
    admin.from("friend_bets").select("id", { count: "exact", head: true }).eq("winner", userId).eq("status", "settled").gte("settled_at", from).lt("settled_at", until),
    admin.from("squad_scores").select("points").eq("user_id", userId).in("gameweek", p.gameweeks),
  ]);
  if (bets.error) throw bets.error;
  if (friends.error) throw friends.error;
  if (scores.error) throw scores.error;
  const won = (bets.data ?? []) as { total_odds: number }[];
  const full = lineup.starters.every(Boolean);
  return {
    win_bets: won.length,
    win_odds: won.filter((b) => Number(b.total_odds) >= 3).length,
    friend_wins: friends.count ?? 0,
    team_points: Math.max(0, ...((scores.data ?? []) as { points: number }[]).map((s) => s.points)),
    chemistry: full ? chemistry(lineup.starters).total : 0,
    leagues: full ? new Set(lineup.starters.map((id) => cardById(id)?.leagueId)).size : 0,
  };
}

async function readBattles(admin: Admin, userId: string, now: number): Promise<Battle[]> {
  const { data, error } = await admin
    .from("squad_battles")
    .select("id, gameweek, challenger, opponent, status")
    .or(`challenger.eq.${userId},opponent.eq.${userId}`)
    .neq("status", "declined")
    .order("gameweek", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  type Row = { id: string; gameweek: number; challenger: string; opponent: string; status: "pending" | "accepted" };
  const open = openGameweek(now)?.number;
  // A challenge nobody answered before the deadline simply lapses.
  const rows = ((data ?? []) as Row[]).filter((r) => r.status === "accepted" || r.gameweek === open);
  if (!rows.length) return [];
  const others = [...new Set(rows.map((r) => (r.challenger === userId ? r.opponent : r.challenger)))];
  const [names, scores] = await Promise.all([
    admin.from("profiles").select("id, username").in("id", others),
    admin.from("squad_scores").select("user_id, gameweek, points, final").in("user_id", [userId, ...others]).in("gameweek", [...new Set(rows.map((r) => r.gameweek))]),
  ]);
  if (names.error) throw names.error;
  if (scores.error) throw scores.error;
  const nameOf = new Map((names.data ?? []).map((n: { id: string; username: string }) => [n.id, n.username]));
  const scoreOf = new Map(((scores.data ?? []) as { user_id: string; gameweek: number; points: number; final: boolean }[]).map((s) => [`${s.user_id}:${s.gameweek}`, s]));
  return rows.map((r) => {
    const other = r.challenger === userId ? r.opponent : r.challenger;
    const mine = scoreOf.get(`${userId}:${r.gameweek}`);
    const theirs = scoreOf.get(`${other}:${r.gameweek}`);
    const a = mine?.points ?? 0;
    const b = theirs?.points ?? 0;
    const started = (gameweek(r.gameweek)?.deadline ?? Infinity) <= now;
    const state: Battle["state"] = r.status === "pending" ? "pending" : !started ? "ready" : !mine?.final ? "live" : a > b ? "won" : a < b ? "lost" : "drawn";
    return {
      id: r.id,
      gameweek: r.gameweek,
      opponent: nameOf.get(other) ?? "player",
      iChallenged: r.challenger === userId,
      state,
      myPoints: started ? a : null,
      theirPoints: started ? b : null,
    };
  });
}

/** Everything the team screen shows, after settling finished matches and gameweeks. */
export async function loadSquad(): Promise<SquadState> {
  const user = await currentUser();
  if (!user) return { is: "signed-out" };
  const admin = createAdminClient();
  const now = Date.now();
  const team = await readTeam(admin, user.id);
  if (!team) return { is: "no-team" };
  const squad = await admin.from("squads").select("budget").eq("user_id", user.id).maybeSingle();
  if (squad.error) throw squad.error;
  if (!squad.data) return { is: "new", team };

  // Settle bets and friend bets first: promo challenges and the wallet depend on them.
  await Promise.all([loadAccount(), loadChallenges(), refreshScores(admin, now)]);
  const open = openGameweek(now);
  const next = open?.number ?? gameweeks().at(-1)!.number;
  const running = currentPromo(now);

  const [lineup, owned, level, wallet, scores, battles] = await Promise.all([
    readLineup(admin, user.id, next),
    readOwned(admin, user.id),
    readLevel(admin, user.id),
    admin.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
    admin.from("squad_scores").select("gameweek, final, detail").eq("user_id", user.id).order("gameweek", { ascending: false }).limit(20),
    readBattles(admin, user.id, now),
  ]);
  if (wallet.error) throw wallet.error;
  if (scores.error) throw scores.error;
  const progress = running ? await promoProgress(admin, user.id, running, lineup) : {};
  const have = new Set(owned.map((o) => o.card));

  return {
    is: "ready",
    squad: {
      team,
      level,
      budget: squad.data.budget as number,
      coins: (wallet.data?.balance as number | undefined) ?? 0,
      open: open ? { number: open.number, deadline: open.deadline } : null,
      lineup,
      chemistry: chemistry(lineup.starters),
      cards: owned
        .flatMap((o) => {
          const c = cardById(o.card);
          return c ? [{ ...view(c), release: o.sellable ? releaseValue(o.paid, next - o.gameweek) : null }] : [];
        })
        .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name)),
      results: ((scores.data ?? []) as { gameweek: number; final: boolean; detail: { score: TeamScore; lineup: Lineup } }[]).map((s) => {
        const g = gameweek(s.gameweek);
        return {
          gameweek: s.gameweek,
          final: s.final,
          played: g?.fixtures.filter((f) => isOver({ ...g, fixtures: [f] }, now)).length ?? 0,
          matches: g?.fixtures.length ?? 0,
          score: s.detail.score,
          lineup: s.detail.lineup,
        };
      }),
      promo: running
        ? {
            name: running.name,
            until: running.until,
            cards: running.cards.map((c) => ({
              card: view(cardById(c.id)!),
              way: c.way,
              progress: c.way.kind === "challenge" ? Math.min(c.way.challenge.target, progress[c.way.challenge.id] ?? 0) : 0,
              owned: have.has(c.id),
            })),
          }
        : null,
      battles,
    },
  };
}

async function storeLineup(admin: Admin, userId: string, n: number, l: Lineup) {
  return admin.rpc("squad_save_lineup", { p_user: userId, p_gameweek: n, p_formation: l.formation, p_starters: l.starters, p_bench: l.bench, p_captain: l.captain });
}

/** Opens team mode with the free budget: with ready-made team `ready`, or empty to fill by hand. */
export async function startSquad(ready: number | null): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const open = openGameweek(Date.now());
  if (!open) return { ok: false, error: CLOSED };
  const admin = createAdminClient();
  if (!(await readTeam(admin, user.id))) return { ok: false, error: "Create your team name and kit first." };
  const started = await admin.rpc("squad_start", { p_user: user.id, p_budget: START_BUDGET });
  if (started.error) return fail(started.error);
  return ready === null ? { ok: true } : fillSquad(ready);
}

const readyMade = (userId: string, n: number) => quickPick(`${userId}:${Math.floor(Number(n)) || 0}`, marketNow(Date.now()));

export interface TeamPreview {
  lineup: Lineup;
  cards: CardView[];
  chemistry: ReturnType<typeof chemistry>;
  cost: number;
}

/** Ready-made team number `n` for this player, to look at before buying it. */
export async function previewTeam(n: number): Promise<TeamPreview | null> {
  const user = await currentUser();
  if (!user) return null;
  const { cards, lineup } = readyMade(user.id, n);
  return { lineup, cards: cards.map((c) => view(cardById(c.id)!)), chemistry: chemistry(lineup.starters), cost: cards.reduce((s, c) => s + c.price, 0) };
}

/** Buys a ready-made team. Only for a team that is still empty and has its whole budget. */
export async function fillSquad(n: number): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const open = openGameweek(Date.now());
  if (!open) return { ok: false, error: CLOSED };
  const admin = createAdminClient();
  const [squad, owned] = await Promise.all([admin.from("squads").select("budget").eq("user_id", user.id).maybeSingle(), readOwned(admin, user.id)]);
  if (squad.error) return fail(squad.error);
  // A second tap finds the team already there.
  if (owned.length) return { ok: true };
  if (squad.data?.budget !== START_BUDGET) return { ok: false, error: "Quick pick only works for a brand-new team." };
  const { cards, lineup } = readyMade(user.id, n);
  const bought = await admin.rpc("squad_buy", {
    p_user: user.id,
    p_gameweek: open.number,
    p_cards: cards.map((c) => ({ card: c.id, price: c.price, star: false, sellable: true })),
    p_max: MAX_OWNED,
  });
  if (bought.error) return fail(bought.error);
  const saved = await storeLineup(admin, user.id, open.number, lineup);
  return saved.error ? fail(saved.error) : { ok: true };
}

/** Buys a footballer, or a promo card sold for coins. Price, level and promo dates are checked here. */
export async function buyCard(cardId: string, slot?: number): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const now = Date.now();
  const open = openGameweek(now);
  if (!open) return { ok: false, error: CLOSED };
  const card = cardById(cardId);
  if (!card) return { ok: false, error: FAILED };
  const { rating, price: marketPrice } = today(card);
  let price = marketPrice;
  if (card.special) {
    const offer = currentPromo(now)?.cards.find((c) => c.id === cardId);
    if (!offer) return { ok: false, error: "This promo has ended." };
    if (offer.way.kind !== "coins") return { ok: false, error: "This card isn't for sale." };
    price = offer.way.price;
  }
  const admin = createAdminClient();
  const need = levelNeeded(rating);
  if (need > 1 && (await readLevel(admin, user.id)) < need) return { ok: false, error: `You need level ${need} to buy this footballer.` };
  const { error } = await admin.rpc("squad_buy", {
    p_user: user.id,
    p_gameweek: open.number,
    p_cards: [{ card: cardId, price, star: rating >= STAR_RATING, sellable: !card.special }],
    p_max: MAX_OWNED,
  });
  if (error) return fail(error);
  const lineup = await readLineup(admin, user.id, open.number);
  const placed = placeCard(lineup, cardId, Number.isInteger(slot) ? slot : undefined);
  if (placed !== lineup) {
    const saved = await storeLineup(admin, user.id, open.number, placed);
    // The card is bought either way; it can still be put in the team by hand.
    if (saved.error) console.error("team mode", saved.error.message);
  }
  return { ok: true };
}

/** Releases a footballer back to the game for part of what they cost. */
export async function releaseCard(cardId: string): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const open = openGameweek(Date.now());
  if (!open) return { ok: false, error: CLOSED };
  const card = cardById(cardId);
  if (!card || card.special) return { ok: false, error: "Special cards can't be released." };
  const admin = createAdminClient();
  const [before, owned] = await Promise.all([readLineup(admin, user.id, open.number), readOwned(admin, user.id)]);
  const mine = owned.find((o) => o.card === cardId);
  if (!mine) return { ok: false, error: ERRORS.not_owned };
  const { error } = await admin.rpc("squad_sell", { p_user: user.id, p_gameweek: open.number, p_card: cardId, p_amount: releaseValue(mine.paid, open.number - mine.gameweek) });
  if (error) return fail(error);
  if (before.captain === cardId) await storeLineup(admin, user.id, open.number, removeCard(before, cardId));
  return { ok: true };
}

const LINEUP_ERRORS = {
  bad_formation: FAILED,
  bad_size: FAILED,
  not_owned: ERRORS.not_owned,
  wrong_position: "That footballer doesn't play in this position.",
  same_player: "A footballer can only be in your team once.",
  bad_captain: "Your captain has to start.",
} as const;

export async function saveLineup(l: Lineup): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const open = openGameweek(Date.now());
  if (!open) return { ok: false, error: CLOSED };
  const ids = (x: unknown): x is string[] => Array.isArray(x) && x.length <= 11 && x.every((s) => typeof s === "string");
  if (!ids(l?.starters) || !ids(l?.bench) || !(l.captain === null || typeof l.captain === "string")) return { ok: false, error: FAILED };
  const admin = createAdminClient();
  const problem = checkLineup(l, (await readOwned(admin, user.id)).map((o) => o.card));
  if (problem) return { ok: false, error: LINEUP_ERRORS[problem] };
  const { error } = await storeLineup(admin, user.id, open.number, l);
  return error ? fail(error) : { ok: true };
}

/** Collects a promo card once its challenge is done. */
export async function claimPromoCard(cardId: string): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const now = Date.now();
  const open = openGameweek(now);
  const running = currentPromo(now);
  const offer = running?.cards.find((c) => c.id === cardId);
  if (!open || !running || !offer) return { ok: false, error: "This promo has ended." };
  if (offer.way.kind !== "challenge") return { ok: false, error: FAILED };
  const admin = createAdminClient();
  const lineup = await readLineup(admin, user.id, open.number);
  const progress = await promoProgress(admin, user.id, running, lineup);
  if ((progress[offer.way.challenge.id] ?? 0) < offer.way.challenge.target) return { ok: false, error: "This challenge isn't finished yet." };
  const { error } = await admin.rpc("squad_earn", { p_user: user.id, p_gameweek: open.number, p_card: cardId, p_max: MAX_OWNED });
  if (error) return fail(error);
  const placed = placeCard(lineup, cardId);
  if (placed !== lineup) await storeLineup(admin, user.id, open.number, placed);
  return { ok: true };
}

export async function challengeTeam(username: string): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const open = openGameweek(Date.now());
  if (!open) return { ok: false, error: CLOSED };
  const { error } = await createAdminClient().rpc("squad_challenge", { p_user: user.id, p_opponent: String(username).trim().replace(/^@/, ""), p_gameweek: open.number });
  return error ? fail(error) : { ok: true };
}

export async function answerBattle(id: string, accept: boolean): Promise<SquadResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const open = openGameweek(Date.now());
  if (!open) return { ok: false, error: CLOSED };
  const { error } = await createAdminClient().rpc("squad_respond", { p_user: user.id, p_id: id, p_gameweek: open.number, p_accept: accept });
  return error ? fail(error) : { ok: true };
}

export interface MarketFilter {
  position?: Position;
  leagueId?: string;
  search?: string;
  maxPrice?: number;
  sort: "rating" | "cheap" | "points" | "rising";
  offset: number;
}

export interface MarketCard extends CardView {
  /** Team points in finished matches this season. */
  points: number;
  level: number;
}

const PAGE = 30;
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function seasonPoints(now: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const g of lockedGameweeks(now))
    for (const [id, list] of gameweekPerformances(g, now)) {
      const pos = cardById(id)?.position;
      if (pos) out.set(id, (out.get(id) ?? 0) + list.reduce((s, p) => s + matchPoints(p, pos), 0));
    }
  return out;
}

/** The transfer market. Public: anyone can look, buying is checked in buyCard. */
export async function searchMarket(f: MarketFilter): Promise<{ cards: MarketCard[]; total: number }> {
  const points = seasonPoints(Date.now());
  const words = plain(String(f.search ?? "")).slice(0, 40).split(/\s+/).filter(Boolean);
  const pts = (id: string) => points.get(id) ?? 0;
  const list = marketNow(Date.now()).filter(
    (p) =>
      (!f.position || p.position === f.position) &&
      (!f.leagueId || p.leagueId === f.leagueId) &&
      (f.maxPrice === undefined || p.price <= f.maxPrice) &&
      words.every((w) => plain(`${p.name} ${CLUBS[p.clubId].name} ${CLUBS[p.clubId].code}`).includes(w)),
  );
  list.sort((a, b) =>
    f.sort === "rising" ? b.change - a.change || b.rating - a.rating : f.sort === "cheap" ? a.price - b.price || b.rating - a.rating : f.sort === "points" ? pts(b.id) - pts(a.id) || b.rating - a.rating : b.rating - a.rating || b.price - a.price,
  );
  const from = Math.max(0, Math.floor(Number(f.offset) || 0));
  return {
    total: list.length,
    cards: list.slice(from, from + PAGE).map((p) => ({ ...view(cardById(p.id)!), points: pts(p.id), level: levelNeeded(p.rating) })),
  };
}

export interface CardForm {
  next: { opponent: string; home: boolean; kickoff: number }[];
  recent: { opponent: string; points: number; minutes: number; goals: number; assists: number }[];
}

/** A footballer's next matches and latest points. */
export async function cardForm(cardId: string): Promise<CardForm | null> {
  const c = cardById(cardId);
  if (!c) return null;
  const now = Date.now();
  const mine = gameweeks()
    .flatMap((g) => g.fixtures)
    .filter((f) => f.homeId === c.clubId || f.awayId === c.clubId)
    .sort((a, b) => a.kickoff - b.kickoff);
  const against = (id: string) => {
    const f = fixtureById(id)!;
    return { opponent: CLUBS[f.homeId === c.clubId ? f.awayId : f.homeId].name, home: f.homeId === c.clubId };
  };
  return {
    next: mine.filter((f) => f.kickoff > now).slice(0, 3).map((f) => ({ ...against(f.id), kickoff: f.kickoff })),
    recent: mine
      .filter((f) => isOver({ number: 0, deadline: 0, fixtures: [f] }, now))
      .slice(-5)
      .reverse()
      .map((f) => {
        const p = matchPerformances(f).find((x) => x.playerId === c.playerId);
        return { opponent: against(f.id).opponent, points: p ? matchPoints(p, c.position) : 0, minutes: p?.minutes ?? 0, goals: p?.goals ?? 0, assists: p?.assists ?? 0 };
      }),
  };
}

export interface TeamRow {
  place: number;
  userId: string;
  username: string;
  country: string | null;
  team: string | null;
  jersey: string;
  colour: string;
  points: number;
  me: boolean;
}

export type TeamScope = "world" | "country" | "friends";
export type TeamPeriod = "week" | "season";

/** The team leaderboard: points from the latest gameweek, or the whole monthly season. */
export async function teamLeaderboard(
  scope: TeamScope,
  period: TeamPeriod,
): Promise<{ rows: TeamRow[]; gameweek: number | null; month: number; needsCountry: boolean; signedIn: boolean }> {
  const user = await currentUser();
  const admin = createAdminClient();
  const now = Date.now();
  await refreshScores(admin, now);
  const latest = lockedGameweeks(now).at(-1)?.number ?? null;
  const season = seasonGameweeks(now);
  const base = { rows: [], gameweek: latest, month: season.month, needsCountry: false, signedIn: !!user };
  if (!latest) return base;

  let country: string | null = null;
  let usernames: string[] | null = null;
  if (scope !== "world") {
    if (!user) return base;
    const { data, error } = await admin.from("profiles").select("username, country").eq("id", user.id).maybeSingle();
    if (error) throw error;
    if (scope === "country") {
      country = (data?.country as string | null) ?? null;
      if (!country) return { ...base, needsCountry: true };
    } else {
      const [social, bets, battles] = await Promise.all([loadFriends(), loadChallenges(), readBattles(admin, user.id, now)]);
      usernames = [
        ...new Set([
          data?.username as string,
          ...(social?.friends ?? []).map((f) => f.username),
          ...rivalsFrom(bets ?? []).map((r) => r.username),
          ...battles.map((b) => b.opponent),
        ]),
      ];
    }
  }
  const { data, error } = await admin.rpc("squad_leaderboard", {
    p_from: period === "week" ? latest : season.from,
    p_to: period === "week" ? latest : season.to,
    p_country: country,
    p_usernames: usernames,
    p_me: user?.id ?? null,
    p_limit: 100,
  });
  if (error) throw error;
  type Row = { place: number; user_id: string; username: string; country: string | null; team: string | null; jersey: string | null; colour: string | null; points: number };
  return {
    ...base,
    rows: ((data ?? []) as Row[]).map((r) => ({
      place: Number(r.place),
      userId: r.user_id,
      username: r.username,
      country: r.country,
      team: r.team,
      jersey: r.jersey ?? "plain",
      colour: r.colour ?? "black",
      points: Number(r.points),
      me: r.user_id === user?.id,
    })),
  };
}

/** Another player's team in a gameweek that has locked. */
export async function rivalSquad(userId: string, n: number): Promise<{ lineup: Lineup; score: TeamScore; cards: CardView[] } | null> {
  if (!lockedGameweeks(Date.now()).some((g) => g.number === n) || !/^[0-9a-f-]{36}$/.test(userId)) return null;
  const { data, error } = await createAdminClient().from("squad_scores").select("detail").eq("user_id", userId).eq("gameweek", n).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { lineup, score } = data.detail as { lineup: Lineup; score: TeamScore };
  return { lineup, score, cards: [...lineup.starters, ...lineup.bench].filter(Boolean).flatMap((id) => cardById(id) ?? []).map(view) };
}

/** Views for any card ids, e.g. footballers in an old line-up who have since been sold. */
export async function cardViews(ids: string[]): Promise<CardView[]> {
  return ids.slice(0, 40).flatMap((id) => cardById(String(id)) ?? []).map(view);
}

/** An example eleven for visitors without an account. */
export async function sampleSquad(): Promise<{ lineup: Lineup; cards: CardView[]; chemistry: number; promo: { name: string; cards: CardView[] } | null }> {
  const { lineup, cards } = quickPick("futero", marketNow(Date.now()));
  const p = currentPromo(Date.now()) ?? promo(1);
  return {
    lineup,
    cards: cards.map((c) => view(cardById(c.id)!)),
    chemistry: chemistry(lineup.starters).total,
    promo: p ? { name: p.name, cards: p.cards.map((c) => view(cardById(c.id)!)) } : null,
  };
}
