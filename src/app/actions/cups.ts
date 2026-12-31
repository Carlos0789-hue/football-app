"use server";

import { CLUBS } from "@/lib/data/clubs";
import { fixtureById, type Fixture } from "@/lib/data/fixtures";
import { checkCup, CLAN_CUP_PRICE, cupOnSale, cupScore, firstRound, MAX_GOALS, outcomeOf, PUBLIC_NOTICE, PUBLIC_RULES, roundMatches, TICKET_PRICE, TICKET_TASKS, type CupFormat, type CupRules, type DuelPick } from "@/lib/cups/cups";
import { CLAN_SIZE } from "@/lib/clans/rules";
import { currentUser, isId, namesOf, resultsFor, rows, type Admin, type Done } from "@/lib/clans/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ERRORS: Record<string, string> = {
  insufficient_gems: "You don't have enough gems.",
  too_many_cups: "Your clan already has two cups running. Finish one first.",
  not_member: "You have to be in the clan for that.",
  no_cup: "This cup isn't open to you.",
  not_host: "Only the host can do that.",
  cup_started: "This cup has already started.",
  cup_full: "This cup is full.",
  too_few_players: "You need at least 3 players to start.",
  entry_closed: "The first match has started, so nobody can join any more.",
  already_in: "You already have a ticket.",
  tasks_missing: "You haven't finished enough daily tasks yet.",
  round_locked: "The first match has started, so picks are closed.",
  not_playing: "You aren't playing in this round.",
};
const FAILED = "Something went wrong. Try again.";
const SIGNED_OUT = "Your session ended. Sign in again.";
const NO_MATCHES = "There aren't enough matches left for this cup. Try another competition.";

async function run<T = null>(fn: string, args: Record<string, unknown>): Promise<Done<T>> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const { data, error } = await createAdminClient().rpc(fn, { p_user: user.id, ...args });
  if (!error) return { ok: true, value: data as T };
  const code = Object.keys(ERRORS).find((k) => error.message.includes(k));
  if (!code) console.error("cups", error.message);
  return { ok: false, error: code ? ERRORS[code] : FAILED };
}

type CupStatus = "open" | "live" | "done" | "cancelled";

interface CupRow {
  id: string;
  kind: "clan" | "public";
  clan_id: string | null;
  edition: string | null;
  host: string | null;
  name: string;
  size: number | null;
  format: CupFormat;
  rounds: number;
  competition: string;
  picks: number;
  price: number;
  status: CupStatus;
  round: number;
  winner: string | null;
}

interface RoundRow {
  round: number;
  matches: string[];
  first_kickoff: string;
  last_kickoff: string;
  done_at: string | null;
}

interface PickRow {
  round: number;
  user_id: string;
  picks: Record<string, DuelPick>;
  goals: number;
  score: number | null;
  goals_off: number | null;
}

export interface CupMatch {
  id: string;
  home: string;
  away: string;
  homeCode: string;
  awayCode: string;
  kickoff: number;
  result: DuelPick | null;
}

export interface CupCard {
  id: string;
  name: string;
  /** Set for a public cup: its pictures and jersey. */
  edition: string | null;
  /** Who paid for a clan cup. */
  host: string | null;
  clan: string | null;
  status: CupStatus;
  /** The player is in it. */
  joined: boolean;
  players: number;
  winner: string | null;
  /** A round is open and this player still has to pick. */
  toPick: boolean;
}

/** The public cup with tickets on sale. */
export interface PublicOffer {
  id: string;
  edition: string;
  firstKickoff: number;
  players: number;
  joined: boolean;
  /** Daily tasks finished since tickets went on sale. */
  tasks: number;
}

export interface CupsData {
  gems: number;
  offer: PublicOffer | null;
  cups: CupCard[];
  winners: { cup: string; edition: string; name: string }[];
  /** The clans this player can set up a cup in. */
  clans: { id: string; name: string }[];
}

export interface CupRound {
  round: number;
  /** Empty until the round's matches are known. */
  matches: CupMatch[];
  firstKickoff: number | null;
  done: boolean;
  /** By username, once the first match has started; before that only the player's own. */
  picks: Record<string, { picks: Record<string, DuelPick>; goals: number; score: number; off: number }>;
  /** Who has picked. */
  ready: string[];
}

export interface CupTie {
  round: number;
  a: string | null;
  b: string | null;
  bye: boolean;
  winner: string | null;
}

export interface CupData {
  id: string;
  edition: string | null;
  rules: CupRules;
  price: number;
  status: CupStatus;
  round: number;
  me: string;
  host: string | null;
  clan: { id: string; name: string } | null;
  joined: boolean;
  winner: string | null;
  /** Everybody in a clan cup; empty for a public one, which has `table`. */
  players: { name: string; seed: number }[];
  total: number;
  /** A public cup's best 50, and this player. */
  table: { name: string; place: number; score: number }[];
  rounds: CupRound[];
  ties: CupTie[];
}

const kickoffs = (m: Fixture[]) => ({
  p_matches: m.map((f) => f.id),
  p_first: new Date(Math.min(...m.map((f) => f.kickoff))).toISOString(),
  p_last: new Date(Math.max(...m.map((f) => f.kickoff))).toISOString(),
});

const PAGE = 1_000;

/** Closes finished rounds and opens the next one. The database makes sure each step happens once. */
async function advance(admin: Admin, cup: CupRow, now: number): Promise<boolean> {
  if (cup.status !== "live") return false;
  const [round] = rows<RoundRow>(await admin.from("cup_rounds").select("*").eq("cup_id", cup.id).eq("round", cup.round));
  if (!round) {
    const next = roundMatches(cup, now, cup.kind === "public" ? PUBLIC_NOTICE : undefined);
    if (!next) return false;
    const { error } = await admin.rpc("open_cup_round", { p_cup: cup.id, p_round: cup.round, ...kickoffs(next) });
    if (error) throw new Error(error.message);
    return true;
  }
  if (round.done_at) return false;
  if (cup.kind === "public" && cup.round === 1 && Date.parse(round.first_kickoff) <= now) {
    const { data, error } = await admin.rpc("close_empty_public_cup", { p_cup: cup.id });
    if (error) throw new Error(error.message);
    if (data === true) return true;
  }
  const results = resultsFor(round.matches, now);
  if (round.matches.some((id) => !results[id])) return false;
  const picks: PickRow[] = [];
  // The database hands out at most 1,000 rows at a time, and a public cup can have more players.
  for (let page: PickRow[] | null = null; !page || page.length === PAGE; ) {
    page = rows<PickRow>(await admin.from("cup_picks").select("round, user_id, picks, goals, score, goals_off").eq("cup_id", cup.id).eq("round", cup.round).order("user_id").range(picks.length, picks.length + PAGE - 1));
    picks.push(...page);
  }
  const scores = Object.fromEntries(
    picks.map((p) => {
      const s = cupScore(p.picks, p.goals, results);
      return [p.user_id, [s.score, s.off]];
    }),
  );
  const { data, error } = await admin.rpc("finish_cup_round", { p_cup: cup.id, p_round: cup.round, p_scores: scores });
  if (error) throw new Error(error.message);
  return data === true;
}

const CUP = "id, kind, clan_id, edition, host, name, size, format, rounds, competition, picks, price, status, round, winner";

async function readCup(admin: Admin, id: string, now: number): Promise<CupRow | null> {
  for (let i = 0; ; i++) {
    const [cup] = rows<CupRow>(await admin.from("cups").select(CUP).eq("id", id));
    // A round that ends opens the next one, so look again; more than a few turns can't happen.
    if (!cup || i > 3 || !(await advance(admin, cup, now))) return cup ?? null;
  }
}

/** Puts the public cup of the moment on sale, if nobody has opened the page since it started. */
async function openPublicCup(admin: Admin, now: number): Promise<CupRow | null> {
  const cup = cupOnSale(now);
  if (!cup) return null;
  const find = async () => rows<CupRow>(await admin.from("cups").select(CUP).eq("edition", cup.id))[0] ?? null;
  const found = await find();
  const matches = found ? null : firstRound(cup);
  if (found || !matches) return found;
  const { error } = await admin.rpc("open_public_cup", {
    p_edition: cup.id, p_name: cup.name, p_opens: new Date(cup.opens).toISOString(), p_rounds: PUBLIC_RULES.rounds, p_competition: PUBLIC_RULES.competition, p_price: TICKET_PRICE, ...kickoffs(matches),
  });
  if (error) throw new Error(error.message);
  return find();
}

const count = async (admin: Admin, cup: string) => {
  const { count: n, error } = await admin.from("cup_players").select("user_id", { count: "exact", head: true }).eq("cup_id", cup);
  if (error) throw new Error(error.message);
  return n ?? 0;
};

/** Everything on the cups page: the public cup on sale, the player's cups, their clans' cups and past winners. */
export async function loadCups(): Promise<CupsData | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const now = Date.now();
  const stale = await admin.rpc("close_stale_cups");
  if (stale.error) throw new Error(stale.error.message);
  const [gems, sale, mine, clans, won] = await Promise.all([
    admin.rpc("claim_beta_gems", { p_user: user.id }),
    openPublicCup(admin, now),
    admin.from("cup_players").select("cup_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20).then((r) => rows<{ cup_id: string }>(r).map((c) => c.cup_id)),
    admin.from("clan_members").select("clans(id, name)").eq("user_id", user.id).then((r) => rows<{ clans: { id: string; name: string } }>(r).map((c) => c.clans)),
    admin.from("cups").select("name, edition, winner").eq("kind", "public").eq("status", "done").not("winner", "is", null).order("finished_at", { ascending: false }).limit(12).then((r) => rows<{ name: string; edition: string; winner: string }>(r)),
  ]);
  if (gems.error) throw new Error(gems.error.message);
  // Cups in the player's clans they haven't joined yet.
  const open = clans.length ? rows<{ id: string }>(await admin.from("cups").select("id").eq("status", "open").in("clan_id", clans.map((c) => c.id))).map((c) => c.id) : [];
  const cups = (await Promise.all([...new Set([...open, ...mine])].map((id) => readCup(admin, id, now)))).filter((c): c is CupRow => !!c && c.status !== "cancelled");
  const ids = cups.map((c) => c.id);
  const [players, rounds, picks, ties, names, tasks, first, inSale] = await Promise.all([
    Promise.all(ids.map(async (id) => [id, await count(admin, id)] as const)).then((l) => new Map(l)),
    admin.from("cup_rounds").select("cup_id, round, first_kickoff").is("done_at", null).in("cup_id", ids).then((r) => rows<{ cup_id: string; round: number; first_kickoff: string }>(r)),
    admin.from("cup_picks").select("cup_id, round").eq("user_id", user.id).in("cup_id", ids).then((r) => rows<{ cup_id: string; round: number }>(r)),
    admin.from("cup_ties").select("cup_id, round").eq("bye", false).or(`a.eq.${user.id},b.eq.${user.id}`).in("cup_id", ids).then((r) => rows<{ cup_id: string; round: number }>(r)),
    namesOf(admin, [...cups.flatMap((c) => [c.host, c.winner]), ...won.map((w) => w.winner)]),
    sale ? admin.rpc("cup_tasks_done", { p_user: user.id, p_cup: sale.id }).then((r) => (r.data as number | null) ?? 0) : 0,
    sale ? admin.from("cup_rounds").select("first_kickoff").eq("cup_id", sale.id).eq("round", 1).then((r) => rows<{ first_kickoff: string }>(r)[0]) : undefined,
    sale ? count(admin, sale.id) : 0,
  ]);
  const at = (list: { cup_id: string; round: number }[], c: CupRow) => list.some((x) => x.cup_id === c.id && x.round === c.round);
  const clanName = (id: string | null) => clans.find((c) => c.id === id)?.name ?? null;
  return {
    gems: gems.data as number,
    offer: sale?.edition && first && sale.status === "live" && Date.parse(first.first_kickoff) > now
      ? { id: sale.id, edition: sale.edition, firstKickoff: Date.parse(first.first_kickoff), players: inSale, joined: mine.includes(sale.id), tasks }
      : null,
    cups: cups.map((c) => {
      const joined = mine.includes(c.id);
      return {
        id: c.id,
        name: c.name,
        edition: c.edition,
        host: c.host ? (names.get(c.host) ?? null) : null,
        clan: clanName(c.clan_id),
        status: c.status,
        joined,
        players: players.get(c.id) ?? 0,
        winner: c.winner ? (names.get(c.winner) ?? null) : null,
        toPick:
          joined &&
          c.status === "live" &&
          rounds.some((r) => r.cup_id === c.id && r.round === c.round && Date.parse(r.first_kickoff) > now) &&
          (c.format === "league" || at(ties, c)) &&
          !at(picks, c),
      };
    }),
    winners: won.map((w) => ({ cup: w.name, edition: w.edition, name: names.get(w.winner) ?? "A player" })),
    clans,
  };
}

/** One cup: a public one for everybody with an account, a clan's for its members and players. */
export async function loadCup(id: string): Promise<CupData | null> {
  const user = await currentUser();
  if (!user || !isId(id)) return null;
  const admin = createAdminClient();
  const now = Date.now();
  const cup = await readCup(admin, id, now);
  if (!cup) return null;
  const isPublic = cup.kind === "public";
  const [[mine], [member], [clan]] = await Promise.all([
    admin.from("cup_players").select("user_id").eq("cup_id", id).eq("user_id", user.id).then((r) => rows<{ user_id: string }>(r)),
    cup.clan_id ? admin.from("clan_members").select("user_id").eq("clan_id", cup.clan_id).eq("user_id", user.id).then((r) => rows<{ user_id: string }>(r)) : [undefined],
    cup.clan_id ? admin.from("clans").select("id, name").eq("id", cup.clan_id).then((r) => rows<{ id: string; name: string }>(r)) : [undefined],
  ]);
  if (!isPublic && !mine && !member) return null;
  const allPicks = admin.from("cup_picks").select("round, user_id, picks, goals, score, goals_off").eq("cup_id", id);
  const [players, table, rounds, picks, ties] = await Promise.all([
    isPublic ? [] : admin.from("cup_players").select("user_id, seed").eq("cup_id", id).order("created_at").then((r) => rows<{ user_id: string; seed: number | null }>(r)),
    isPublic ? admin.rpc("cup_table", { p_cup: id, p_user: user.id }).then((r) => rows<{ username: string; place: number; score: number; players: number }>(r)) : [],
    admin.from("cup_rounds").select("*").eq("cup_id", id).order("round").then((r) => rows<RoundRow>(r)),
    // Thousands can play a public cup, so everybody only sees their own picks there.
    (isPublic ? allPicks.eq("user_id", user.id) : allPicks).then((r) => rows<PickRow>(r)),
    admin.from("cup_ties").select("round, slot, a, b, bye, winner").eq("cup_id", id).order("round").order("slot").then((r) => rows<{ round: number; a: string | null; b: string | null; bye: boolean; winner: string | null }>(r)),
  ]);
  const names = await namesOf(admin, [user.id, cup.host, cup.winner, ...players.map((p) => p.user_id)]);
  const nameOf = (x: string | null) => (x ? (names.get(x) ?? null) : null);
  return {
    id,
    edition: cup.edition,
    rules: { name: cup.name, format: cup.format, rounds: cup.rounds, competition: cup.competition, picks: cup.picks },
    price: cup.price,
    status: cup.status,
    round: cup.round,
    me: nameOf(user.id) ?? "",
    host: nameOf(cup.host),
    clan: clan ?? null,
    joined: !!mine,
    winner: nameOf(cup.winner),
    players: players.map((p) => ({ name: nameOf(p.user_id) ?? "player", seed: p.seed ?? 0 })),
    total: isPublic ? Number(table[0]?.players ?? 0) : players.length,
    table: table.map((t) => ({ name: t.username, place: Number(t.place), score: Number(t.score) })),
    rounds: rounds.map((r) => {
      const results = resultsFor(r.matches, now);
      const started = Date.parse(r.first_kickoff) <= now;
      const saved = picks.filter((p) => p.round === r.round);
      return {
        round: r.round,
        matches: r.matches.flatMap((m) => {
          const f = fixtureById(m);
          const res = results[m];
          return f ? [{ id: m, home: CLUBS[f.homeId].name, away: CLUBS[f.awayId].name, homeCode: CLUBS[f.homeId].code, awayCode: CLUBS[f.awayId].code, kickoff: f.kickoff, result: res ? outcomeOf(res) : null }] : [];
        }),
        firstKickoff: Date.parse(r.first_kickoff),
        done: !!r.done_at,
        // Picks stay secret until the first match starts, so nobody can copy.
        picks: Object.fromEntries(
          saved
            .filter((p) => started || p.user_id === user.id)
            .map((p) => {
              const live = cupScore(p.picks, p.goals, results);
              return [nameOf(p.user_id) ?? "player", { picks: p.picks, goals: p.goals, score: p.score ?? live.score, off: p.goals_off ?? live.off }];
            }),
        ),
        ready: saved.map((p) => nameOf(p.user_id) ?? "player"),
      };
    }),
    ties: ties.map((t) => ({ round: t.round, a: nameOf(t.a), b: nameOf(t.b), bye: t.bye, winner: nameOf(t.winner) })),
  };
}

/** Pays for a clan cup. The price comes from the server's own list. */
export async function createClanCup(clanId: string, rules: CupRules): Promise<Done<string>> {
  const name = checkCup(rules);
  if (!name.ok) return name;
  if (!isId(clanId)) return { ok: false, error: FAILED };
  if (!roundMatches(rules, Date.now())) return { ok: false, error: NO_MATCHES };
  return run<string>("create_clan_cup", {
    p_clan: clanId, p_name: name.value, p_size: CLAN_SIZE, p_format: rules.format, p_rounds: rules.rounds, p_competition: rules.competition, p_picks: rules.picks, p_price: CLAN_CUP_PRICE,
  });
}

export async function joinClanCup(id: string, join: boolean): Promise<Done> {
  return isId(id) ? run("join_clan_cup", { p_cup: id, p_join: join === true }) : { ok: false, error: FAILED };
}

/** Gets a ticket for a public cup, with gems or with finished daily tasks. The cup's jersey comes with both. */
export async function enterPublicCup(id: string, how: "gems" | "tasks"): Promise<Done> {
  return isId(id) ? run("enter_public_cup", { p_cup: id, p_tasks: how === "tasks" ? TICKET_TASKS : null }) : { ok: false, error: FAILED };
}

/** Calls an open cup off. The host gets the gems back. */
export async function cancelCup(id: string): Promise<Done<number>> {
  return isId(id) ? run<number>("cancel_cup", { p_cup: id }) : { ok: false, error: FAILED };
}

export async function startCup(id: string): Promise<Done> {
  if (!isId(id)) return { ok: false, error: FAILED };
  const [cup] = rows<CupRow>(await createAdminClient().from("cups").select(CUP).eq("id", id));
  const matches = cup && roundMatches(cup, Date.now());
  if (!matches) return { ok: false, error: cup ? NO_MATCHES : FAILED };
  return run("start_cup", { p_cup: id, ...kickoffs(matches) });
}

export async function saveCupPicks(id: string, round: number, picks: Record<string, DuelPick>, goals: number): Promise<Done> {
  if (!isId(id) || !Number.isInteger(round) || !Number.isInteger(goals) || goals < 0 || goals > MAX_GOALS) return { ok: false, error: FAILED };
  return run("save_cup_picks", { p_cup: id, p_round: round, p_picks: picks, p_goals: goals });
}
