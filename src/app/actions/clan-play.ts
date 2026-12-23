"use server";

import { CLUBS } from "@/lib/data/clubs";
import { fixtureById, upcoming, type Fixture } from "@/lib/data/fixtures";
import type { CrestLook } from "@/lib/clans/crest";
import { clanError } from "@/lib/clans/errors";
import { clanLevel, isLeader, isOutcome, POT_DAYS, POT_MAX_STAKE, type ClanRole, type Outcome } from "@/lib/clans/rules";
import { call, currentUser, isId, namesOf, readBoard, readPicks, resultsFor, rows, settleClans, type Admin, type Done, type PickRow, type WarRow } from "@/lib/clans/server";
import { HOUSE_NAME, outcomeOf, pickOdds, pickPoints, totalPoints, warLock, warSlate, warWeek, WAR_PICKS, type WarPick } from "@/lib/clans/war";
import type { Club } from "@/lib/data/competitions";
import { MIN_STAKE } from "@/lib/engine/config";
import { createAdminClient } from "@/lib/supabase/admin";

type Side = Pick<Club, "name" | "code" | "colors">;
export interface MatchFace {
  id: string;
  kickoff: number;
  home: Side;
  away: Side;
}

const side = (id: string): Side => ({ name: CLUBS[id].name, code: CLUBS[id].code, colors: CLUBS[id].colors });
const matchFace = (f: Fixture): MatchFace => ({ id: f.id, kickoff: f.kickoff, home: side(f.homeId), away: side(f.awayId) });

async function membership(admin: Admin, clanId: string): Promise<{ userId: string; role: ClanRole } | null> {
  const user = await currentUser();
  if (!user || !isId(clanId)) return null;
  const m = rows<{ role: ClanRole }>(await admin.from("clan_members").select("role").eq("clan_id", clanId).eq("user_id", user.id))[0];
  return m ? { userId: user.id, role: m.role } : null;
}

// Clan pot --------------------------------------------------------------------

export interface PotEntry {
  username: string;
  me: boolean;
  pick: Outcome;
  stake: number;
  payout: number | null;
}

export interface Pot {
  id: string;
  match: MatchFace;
  startedBy: string | null;
  minStake: number;
  status: "open" | "settled" | "refunded";
  outcome: Outcome | null;
  entries: PotEntry[];
  canCancel: boolean;
}

export interface PotsView {
  open: Pot | null;
  past: Pot[];
  /** Whether this player may start a pot, and join one somebody else started. */
  canStart: boolean;
  canJoin: boolean;
  /** Matches a new pot can be played on. */
  matches: MatchFace[];
}

export async function loadPots(clanId: string): Promise<PotsView | null> {
  const admin = createAdminClient();
  const me = await membership(admin, clanId);
  if (!me) return null;
  const now = Date.now();
  await settleClans(admin, [clanId], now);
  type Row = {
    id: string; min_stake: number; status: Pot["status"]; outcome: Outcome | null; started_by: string | null;
    matches: { provider_id: string } | null;
    clan_pot_entries: { user_id: string; pick: Outcome; stake: number; payout: number | null }[];
  };
  const [pots, club, access] = await Promise.all([
    admin
      .from("clan_pots")
      .select("id, min_stake, status, outcome, started_by, matches(provider_id), clan_pot_entries(user_id, pick, stake, payout)")
      .eq("clan_id", clanId)
      .order("created_at", { ascending: false })
      .limit(11)
      .then((r) => rows<Row>(r)),
    admin.rpc("has_club", { p_user: me.userId }),
    admin.rpc("app_setting", { p_key: "clan_pot_join" }),
  ]);
  const names = await namesOf(admin, pots.flatMap((p) => [p.started_by, ...p.clan_pot_entries.map((e) => e.user_id)]));
  const list = pots.flatMap((p): Pot[] => {
    const f = p.matches ? fixtureById(p.matches.provider_id) : undefined;
    if (!f) return [];
    return [{
      id: p.id,
      match: matchFace(f),
      startedBy: p.started_by && (names.get(p.started_by) ?? null),
      minStake: p.min_stake,
      status: p.status,
      outcome: p.outcome,
      entries: p.clan_pot_entries
        .map((e) => ({ username: names.get(e.user_id) ?? "player", me: e.user_id === me.userId, pick: e.pick, stake: e.stake, payout: e.payout }))
        .sort((a, b) => b.stake - a.stake || a.username.localeCompare(b.username)),
      canCancel: p.status === "open" && f.kickoff > now && (p.started_by === me.userId || isLeader(me.role)),
    }];
  });
  const canStart = club.data === true;
  return {
    open: list.find((p) => p.status === "open") ?? null,
    past: list.filter((p) => p.status !== "open").slice(0, 10),
    canStart,
    canJoin: canStart || access.data === "all",
    matches: potMatches(now).map(matchFace),
  };
}

/** The biggest matches of the next days; before the schedule starts, of its first days. */
function potMatches(now: number): Fixture[] {
  const next = upcoming(now);
  const until = Math.max(now, next[0]?.kickoff ?? now) + POT_DAYS * 86_400_000;
  const soon = next.filter((f) => f.kickoff <= until && f.tier !== "regular");
  return [...soon.filter((f) => f.tier === "big"), ...soon.filter((f) => f.tier !== "big")].slice(0, 20).sort((a, b) => a.kickoff - b.kickoff);
}

const stakeOk = (n: unknown, min: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= POT_MAX_STAKE;

export async function startPot(clanId: string, matchId: string, pick: Outcome, stake: number, minStake: number): Promise<Done<string>> {
  const f = potMatches(Date.now()).find((x) => x.id === matchId);
  if (!f) return { ok: false, error: clanError("kicked_off") };
  if (!isOutcome(pick)) return { ok: false, error: "Pick a result." };
  if (!stakeOk(minStake, MIN_STAKE) || !stakeOk(stake, minStake)) return { ok: false, error: clanError("bad_stake") };
  return call<string>("start_clan_pot", {
    p_clan: clanId,
    p_match: {
      provider_id: f.id, competition: f.competitionId, kickoff: new Date(f.kickoff).toISOString(),
      home_club: CLUBS[f.homeId].name, away_club: CLUBS[f.awayId].name, tier: f.tier,
    },
    p_pick: pick,
    p_stake: stake,
    p_min_stake: minStake,
  });
}

export async function joinPot(potId: string, pick: Outcome, stake: number): Promise<Done> {
  if (!isOutcome(pick)) return { ok: false, error: "Pick a result." };
  if (!stakeOk(stake, MIN_STAKE)) return { ok: false, error: clanError("bad_stake") };
  return call("join_clan_pot", { p_pot: potId, p_pick: pick, p_stake: stake });
}

export async function cancelPot(potId: string): Promise<Done> {
  return call("cancel_clan_pot", { p_pot: potId });
}

// Clan Wars -------------------------------------------------------------------

export interface WarMatch extends MatchFace {
  odds: Record<Outcome, number>;
  result: { home: number; away: number; outcome: Outcome } | null;
  /** How many clan members back each result. */
  clanPicks: Record<Outcome, number>;
  mine: { pick: Outcome; home: number | null; away: number | null; points: number | null } | null;
}

export interface WarSide extends CrestLook {
  id: string | null;
  name: string;
  trophies: number;
  level: number;
}

export interface WarView {
  week: string | null;
  lockAt: number;
  matches: WarMatch[];
  myPoints: number;
  /** Members with all five picks. */
  ready: number;
  members: number;
  state: "not_entered" | "searching" | "matched" | "running" | "finished";
  canEnter: boolean;
  us: WarSide;
  them: WarSide | null;
  score: { us: number; them: number } | null;
  duels: { us: string; them: string; mine: boolean; usPoints: number; themPoints: number; winner: "us" | "them" | null }[];
  history: { week: string; them: string; us: number; score: number }[];
}

const HOUSE: WarSide = { id: null, name: HOUSE_NAME, shape: "circle", symbol: "star", colour: "black", trophies: 0, level: 1 };

export async function loadWar(clanId: string): Promise<WarView | null> {
  const admin = createAdminClient();
  const me = await membership(admin, clanId);
  if (!me) return null;
  const now = Date.now();
  await settleClans(admin, [clanId], now);

  const week = warWeek(now);
  const [entry, wars, members] = await Promise.all([
    week ? admin.from("clan_war_entries").select("war_id").eq("clan_id", clanId).eq("week", week).then((r) => rows<{ war_id: string | null }>(r)[0]) : undefined,
    admin
      .from("clan_wars")
      .select("*")
      .or(`clan_a.eq.${clanId},clan_b.eq.${clanId}`)
      .order("week", { ascending: false })
      .limit(8)
      .then((r) => rows<WarRow>(r)),
    admin.from("clan_members").select("user_id", { count: "exact", head: true }).eq("clan_id", clanId),
  ]);
  const war = wars.find((w) => w.id === entry?.war_id) ?? null;
  const otherOf = (w: WarRow) => (w.clan_a === clanId ? w.clan_b : w.clan_a);

  const clanIds = [...new Set([clanId, ...wars.map(otherOf)].filter((c): c is string => c !== null))];
  const clans = new Map(
    rows<CrestLook & { id: string; name: string; trophies: number; xp: number }>(await admin.from("clans").select("id, name, shape, symbol, colour, trophies, xp").in("id", clanIds)).map((c) => [
      c.id,
      { id: c.id, name: c.name, shape: c.shape, symbol: c.symbol, colour: c.colour, trophies: c.trophies, level: clanLevel(c.xp).level },
    ]),
  );
  const us = clans.get(clanId);
  if (!us) return null;
  const themOf = (w: WarRow): WarSide => clans.get(otherOf(w) ?? "") ?? (w.house ? HOUSE : { ...HOUSE, name: "A deleted clan" });

  const slate = week ? warSlate(week) : [];
  const lockAt = slate.length ? warLock(slate) : 0;
  const picks = week ? await readPicks(admin, week, [clanId]) : [];
  const mine = picks.filter((p) => p.user_id === me.userId);
  const results = resultsFor(slate.map((f) => f.id), now);
  const matches = slate
    .flatMap((f): WarMatch[] => {
      const odds = pickOdds(f);
      if (!odds) return [];
      const count = (o: Outcome) => picks.filter((p) => p.fixture === f.id && p.pick === o).length;
      const p = mine.find((x) => x.fixture === f.id);
      const r = results[f.id];
      return [{
        ...matchFace(f),
        odds,
        result: r?.status === "finished" ? { ...r.ft, outcome: outcomeOf(r.ft.home, r.ft.away) } : null,
        clanPicks: { "1": count("1"), X: count("X"), "2": count("2") },
        mine: p ? { pick: p.pick, home: p.home, away: p.away, points: pickPoints(p, r) } : null,
      }];
    })
    .sort((a, b) => a.kickoff - b.kickoff);

  let score: WarView["score"] = null;
  let duels: WarView["duels"] = [];
  if (war?.size) {
    const { board, players } = await readBoard(admin, war, now);
    const names = await namesOf(admin, players.map((p) => p.user_id));
    const weAreA = war.clan_a === clanId;
    const them = otherOf(war);
    const line = (clan: string | null) => players.filter((p) => p.clan_id === clan);
    const [ours, theirs] = [line(clanId), line(them)];
    // A finished war shows the points it was closed with.
    const a = war.points_a ?? board.a;
    const b = war.points_b ?? board.b;
    score = weAreA ? { us: a, them: b } : { us: b, them: a };
    duels = board.duels.map((d, i) => ({
      us: names.get(ours[i]?.user_id ?? "") ?? "–",
      them: war.house ? "House" : (names.get(theirs[i]?.user_id ?? "") ?? "–"),
      mine: ours[i]?.user_id === me.userId,
      usPoints: weAreA ? d.a : d.b,
      themPoints: weAreA ? d.b : d.a,
      winner: d.winner === null ? null : (d.winner === "a") === weAreA ? "us" : "them",
    }));
  }

  return {
    week,
    lockAt,
    matches,
    myPoints: totalPoints(mine, results),
    ready: readyCount(picks),
    members: members.count ?? 0,
    state: !entry ? "not_entered" : !war ? "searching" : war.finished_at ? "finished" : war.size ? "running" : "matched",
    canEnter: !entry && isLeader(me.role) && lockAt > now,
    us,
    them: war ? themOf(war) : null,
    score,
    duels,
    history: wars
      .filter((w) => w.finished_at && w.id !== war?.id)
      .map((w) => {
        const weAreA = w.clan_a === clanId;
        return { week: w.week, them: themOf(w).name, us: (weAreA ? w.points_a : w.points_b) ?? 0, score: (weAreA ? w.points_b : w.points_a) ?? 0 };
      }),
  };
}

function readyCount(picks: PickRow[]): number {
  const n = new Map<string, number>();
  for (const p of picks) n.set(p.user_id, (n.get(p.user_id) ?? 0) + 1);
  return [...n.values()].filter((x) => x === WAR_PICKS).length;
}

export async function enterWar(clanId: string): Promise<Done<string | null>> {
  const week = warWeek(Date.now());
  if (!week) return { ok: false, error: "There are no war matches yet." };
  return call<string | null>("enter_clan_war", { p_clan: clanId, p_week: week, p_lock_at: new Date(warLock(warSlate(week))).toISOString() });
}

/** Saves the player's war picks. Odds and kick-offs always come from the server. */
export async function saveWarPicks(clanId: string, input: { fixture: string; pick: Outcome; home: number | null; away: number | null }[]): Promise<Done> {
  const week = warWeek(Date.now());
  if (!week || !Array.isArray(input)) return { ok: false, error: clanError("") };
  if (input.length > WAR_PICKS) return { ok: false, error: clanError("too_many_picks") };
  const slate = warSlate(week);
  const picks: (WarPick & { kickoff: string })[] = [];
  for (const p of input) {
    const f = slate.find((x) => x.id === p.fixture);
    const odds = f && pickOdds(f);
    if (!f || !odds || !isOutcome(p.pick) || picks.some((x) => x.fixture === f.id)) return { ok: false, error: clanError("") };
    const goals = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 9;
    const scored = goals(p.home) && goals(p.away);
    if (scored && outcomeOf(p.home!, p.away!) !== p.pick) return { ok: false, error: "An exact score has to match the result you picked." };
    picks.push({ fixture: f.id, pick: p.pick, odds: odds[p.pick], home: scored ? p.home : null, away: scored ? p.away : null, kickoff: new Date(f.kickoff).toISOString() });
  }
  return call("save_war_picks", { p_clan: clanId, p_week: week, p_picks: picks });
}

