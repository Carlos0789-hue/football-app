"use server";

import type { StyleId } from "@/lib/card/stats";
import { standing } from "@/lib/card/ranks";
import { START_SCORE } from "@/lib/card/stats";
import type { CardFace } from "@/components/card/PlayerCard";
import { crestAllowed, type CrestLook } from "@/lib/clans/crest";
import { clanError } from "@/lib/clans/errors";
import { checkClanName, checkLine, clanLevel, MOTTO_MAX, NOTICE_MAX, STARTERS, weekOf, type ClanRole } from "@/lib/clans/rules";
import { call, currentUser, isId, namesOf, rows, settleClans, type Admin, type Done } from "@/lib/clans/server";
import { ownsEmote } from "@/lib/gems/server";
import { emoteById, packFor } from "@/lib/social/emotes";
import { clean } from "@/lib/social/filter";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ClanFace extends CrestLook {
  id: string;
  name: string;
  members: number;
  trophies: number;
  level: number;
}

export interface MyClan extends ClanFace {
  role: ClanRole;
  unread: number;
  last: string | null;
  openPot: boolean;
}

export interface ClansHome {
  club: boolean;
  /** Futero Club can be switched on for free while the beta runs. */
  clubFree: boolean;
  mine: MyClan[];
  invites: ClanFace[];
}

export interface ClubState {
  club: boolean;
  free: boolean;
  paid: boolean;
}

interface FaceRow extends CrestLook {
  id: string;
  name: string;
  trophies: number;
  xp: number;
  clan_members: { count: number }[];
}
const FACE = "id, name, shape, symbol, colour, trophies, xp, clan_members(count)";
const face = (r: FaceRow): ClanFace => ({
  id: r.id, name: r.name, shape: r.shape, symbol: r.symbol, colour: r.colour, trophies: r.trophies, members: r.clan_members[0]?.count ?? 0, level: clanLevel(r.xp).level,
});

async function readClub(admin: Admin, userId: string): Promise<ClubState> {
  const [club, free, row] = await Promise.all([
    admin.rpc("has_club", { p_user: userId }),
    admin.rpc("app_setting", { p_key: "club_free_in_beta" }),
    admin.from("club_memberships").select("source").eq("user_id", userId).maybeSingle(),
  ]);
  if (club.error) throw new Error(club.error.message);
  return { club: club.data === true, free: free.data === "true", paid: club.data === true && row.data?.source === "paid" };
}

export async function loadClub(): Promise<ClubState | null> {
  const user = await currentUser();
  return user ? readClub(createAdminClient(), user.id) : null;
}

export async function setBetaClub(on: boolean): Promise<Done<boolean>> {
  return call<boolean>("set_beta_club", { p_on: on });
}

function preview(m: { kind: string; body: string; deleted: boolean; profiles: { username: string } | null }): string {
  const who = m.profiles?.username;
  if (m.kind === "news") return who ? `${who} ${m.body}` : m.body;
  const text = m.deleted ? "Message deleted" : m.kind === "bet" ? "Shared a bet" : m.kind === "emote" ? (emoteById(m.body)?.glyph ?? "Emote") : m.body;
  return `${who ?? "player"}: ${text}`;
}

/** The player's clans and invites. Also settles their clans' finished pots and wars. */
export async function loadMyClans(): Promise<ClansHome | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [club, members, invites] = await Promise.all([
    readClub(admin, user.id),
    admin.from("clan_members").select("role, last_read, clan_id").eq("user_id", user.id).order("joined_at").then((r) => rows<{ role: ClanRole; last_read: number; clan_id: string }>(r)),
    admin
      .from("clan_invites")
      .select(`clans(${FACE})`)
      .eq("user_id", user.id)
      .eq("kind", "invite")
      .then((r) => rows<{ clans: FaceRow }>(r)),
  ]);
  const ids = members.map((m) => m.clan_id);
  // Showing the clans matters more than settling them; the next look tries again.
  await settleClans(admin, ids, Date.now()).catch((e) => console.error("settleClans", e));
  const faces = ids.length ? rows<FaceRow>(await admin.from("clans").select(FACE).in("id", ids)) : [];
  const mine = await Promise.all(
    members.map(async (m): Promise<MyClan | null> => {
      const row = faces.find((f) => f.id === m.clan_id);
      if (!row) return null;
      const [last, unread, pot] = await Promise.all([
        admin.from("clan_messages").select("kind, body, deleted, profiles!clan_messages_user_id_fkey(username)").eq("clan_id", m.clan_id).order("id", { ascending: false }).limit(1).then((r) => rows<Parameters<typeof preview>[0]>(r)[0]),
        admin.from("clan_messages").select("id", { count: "exact", head: true }).eq("clan_id", m.clan_id).gt("id", m.last_read).neq("user_id", user.id),
        admin.from("clan_pots").select("id", { count: "exact", head: true }).eq("clan_id", m.clan_id).eq("status", "open"),
      ]);
      return {
        ...face(row),
        role: m.role,
        unread: unread.count ?? 0,
        last: last ? preview(last) : null,
        openPot: (pot.count ?? 0) > 0,
      };
    }),
  );
  return { club: club.club, clubFree: club.free, mine: mine.filter((c) => c !== null), invites: invites.map((i) => face(i.clans)) };
}

/** Clans to join: by name, or the strongest ones. */
export async function findClans(query: string): Promise<ClanFace[]> {
  const admin = createAdminClient();
  const text = String(query ?? "").trim().slice(0, 24);
  let q = admin.from("clans").select(FACE);
  if (text) q = q.ilike("name", `%${text.replace(/[\\%_]/g, "\\$&")}%`);
  return rows<FaceRow>(await q.order("trophies", { ascending: false }).order("created_at").limit(20)).map(face);
}

export interface ClanMember {
  id: string;
  username: string;
  role: ClanRole;
  club: boolean;
  me: boolean;
  /** Line-up place this week; 1 to 11 start. Null for people who can't see the line-up yet. */
  slot: number | null;
  form: number | null;
  style: StyleId | null;
  card: CardFace | null;
  placed: number;
  won: number;
}

export interface ClanView extends CrestLook {
  id: string;
  name: string;
  motto: string;
  notice: string;
  country: string | null;
  joinMode: "open" | "request";
  trophies: number;
  level: { level: number; into: number; need: number };
  role: ClanRole | null;
  club: boolean;
  /** The signed-in player's open request or invite. */
  pending: "request" | "invite" | null;
  members: ClanMember[];
  /** Average card number of the starting eleven. */
  rating: number | null;
  goal: { done: number; target: number };
  requests: { id: string; username: string }[];
}

interface TeamRow {
  user_id: string;
  username: string;
  role: ClanRole;
  club: boolean;
  slot: number | null;
  form: number | null;
  style: StyleId | null;
  shirt_name: string;
  shirt_number: number;
  stats: number[];
  score: number;
  place: number;
  total: number;
  jersey: string | null;
  logo: string | null;
  placed: number;
  won: number;
}

export async function loadClan(clanId: string): Promise<ClanView | null> {
  if (!isId(clanId)) return null;
  const admin = createAdminClient();
  const user = await currentUser();
  const found = rows<CrestLook & { id: string; name: string; motto: string; notice: string; country: string | null; join_mode: "open" | "request" }>(
    await admin.from("clans").select("id, name, motto, notice, country, join_mode, shape, symbol, colour").eq("id", clanId),
  )[0];
  if (!found) return null;
  const now = Date.now();
  const week = weekOf(now);
  await settleClans(admin, [clanId], now).catch((e) => console.error("settleClans", e));
  const synced = await admin.rpc("sync_clan_lineup", { p_clan: clanId, p_week: week });
  if (synced.error) throw new Error(synced.error.message);
  const crowns = await admin.rpc("award_clan_crowns", { p_clan: clanId });
  if (crowns.error) console.error("award_clan_crowns", crowns.error.message);
  const goal = rows<{ done: number; target: number }>(await admin.rpc("sync_clan_goal", { p_clan: clanId, p_week: week }))[0];

  const [team, totals, invites, club] = await Promise.all([
    admin.rpc("clan_team", { p_clan: clanId, p_week: week }).then((r) => rows<TeamRow>(r)),
    admin.from("clans").select("trophies, xp").eq("id", clanId).then((r) => rows<{ trophies: number; xp: number }>(r)[0]),
    admin.from("clan_invites").select("user_id, kind").eq("clan_id", clanId).order("created_at").then((r) => rows<{ user_id: string; kind: "request" | "invite" }>(r)),
    user ? readClub(admin, user.id) : null,
  ]);
  if (!totals) return null;
  const members = team.map((t): ClanMember => {
    const place = t.style ? standing(Number(t.place), Number(t.total), Number(t.score) > START_SCORE) : null;
    return {
      id: t.user_id,
      username: t.username,
      role: t.role,
      club: t.club,
      me: t.user_id === user?.id,
      slot: t.slot,
      form: t.form,
      style: t.style,
      card: place && {
        rank: place.rank, number: place.number, shirtName: t.shirt_name, shirtNumber: t.shirt_number,
        jersey: t.jersey ?? "black", logo: t.logo ?? "futero", stats: t.stats,
      },
      placed: Number(t.placed),
      won: Number(t.won),
    };
  });
  const role = members.find((m) => m.me)?.role ?? null;
  const numbers = members.filter((m) => m.slot !== null && m.slot <= STARTERS && m.card).map((m) => m.card!.number);
  const requests = role && role !== "member" ? invites.filter((i) => i.kind === "request") : [];
  const names = await namesOf(admin, requests.map((r) => r.user_id));
  return {
    id: found.id,
    name: found.name,
    motto: found.motto,
    notice: role ? found.notice : "",
    country: found.country,
    joinMode: found.join_mode,
    shape: found.shape,
    symbol: found.symbol,
    colour: found.colour,
    trophies: totals.trophies,
    level: clanLevel(totals.xp),
    role,
    club: club?.club ?? false,
    pending: (user && invites.find((i) => i.user_id === user.id)?.kind) || null,
    members,
    rating: numbers.length ? Math.round(numbers.reduce((a, b) => a + b, 0) / numbers.length) : null,
    goal,
    requests: requests.map((r) => ({ id: r.user_id, username: names.get(r.user_id) ?? "player" })),
  };
}

export interface ClanForm extends CrestLook {
  name: string;
  motto: string;
  country: string | null;
  joinMode: "open" | "request";
}

/** Creates a clan, or changes one when `clanId` is given. */
export async function saveClan(form: ClanForm, clanId?: string): Promise<Done<string>> {
  const name = checkClanName(form.name);
  if (!name.ok) return name;
  const motto = checkLine(form.motto, MOTTO_MAX);
  if (!motto.ok) return motto;
  let level = 1;
  if (clanId !== undefined) {
    if (!isId(clanId)) return { ok: false, error: clanError("no_clan") };
    const { data } = await createAdminClient().from("clans").select("xp").eq("id", clanId).maybeSingle();
    level = clanLevel(data?.xp ?? 0).level;
  }
  if (!crestAllowed(form, level)) return { ok: false, error: "That crest isn't unlocked yet." };
  const args = {
    p_name: name.value,
    p_motto: motto.value,
    p_shape: form.shape,
    p_symbol: form.symbol,
    p_colour: form.colour,
    p_country: /^[A-Z]{2}$/.test(form.country ?? "") ? form.country : null,
    p_join_mode: form.joinMode === "request" ? "request" : "open",
  };
  if (clanId === undefined) return call<string>("create_clan", args);
  const r = await call("edit_clan", { p_clan: clanId, ...args });
  return r.ok ? { ok: true, value: clanId } : r;
}

export async function setNotice(clanId: string, notice: string): Promise<Done> {
  const line = checkLine(notice, NOTICE_MAX);
  return line.ok ? call("set_clan_notice", { p_clan: clanId, p_notice: line.value }) : line;
}

export async function joinClan(clanId: string): Promise<Done<"joined" | "requested">> {
  return call("join_clan", { p_clan: clanId });
}

export async function inviteToClan(clanId: string, username: string): Promise<Done<"joined" | "invited">> {
  return call("invite_to_clan", { p_clan: clanId, p_username: String(username ?? "").trim().replace(/^@/, "") });
}

/** A leader accepts or declines a request. */
export async function answerRequest(clanId: string, userId: string, accept: boolean): Promise<Done> {
  return call("answer_clan_request", { p_clan: clanId, p_target: userId, p_accept: accept });
}

/** The player takes back their own request or turns down an invite. */
export async function dropInvite(clanId: string): Promise<Done> {
  const user = await currentUser();
  if (!user) return { ok: false, error: clanError("not_signed_in") };
  return call("answer_clan_request", { p_clan: clanId, p_target: user.id, p_accept: false });
}

export async function leaveClan(clanId: string): Promise<Done> {
  return call("leave_clan", { p_clan: clanId });
}

export async function removeMember(clanId: string, userId: string): Promise<Done> {
  return call("remove_clan_member", { p_clan: clanId, p_target: userId });
}

export async function setRole(clanId: string, userId: string, role: ClanRole): Promise<Done> {
  return call("set_clan_role", { p_clan: clanId, p_target: userId, p_role: role });
}

export async function deleteClan(clanId: string): Promise<Done> {
  return call("delete_clan", { p_clan: clanId });
}

export interface SharedLeg {
  matchId: string;
  marketId: string;
  selectionId: string;
  label: string;
  marketName: string;
  matchLabel: string;
  odds: number;
}

export interface ClanMessage {
  id: number;
  userId: string | null;
  username: string;
  mine: boolean;
  kind: "text" | "emote" | "bet" | "news";
  body: string;
  bet: { odds: number; legs: SharedLeg[] } | null;
  deleted: boolean;
  at: number;
}

const CHAT_PAGE = 60;

/** Newest messages, or the page before `before`. Reading the newest marks the chat as read. */
export async function loadClanChat(clanId: string, before?: number): Promise<{ messages: ClanMessage[]; more: boolean } | null> {
  const user = await currentUser();
  if (!user || !isId(clanId)) return null;
  const admin = createAdminClient();
  const me = rows<{ last_read: number }>(await admin.from("clan_members").select("last_read").eq("clan_id", clanId).eq("user_id", user.id))[0];
  if (!me) return null;
  let q = admin.from("clan_messages").select("id, user_id, kind, body, data, deleted, created_at, profiles!clan_messages_user_id_fkey(username)").eq("clan_id", clanId);
  if (before) q = q.lt("id", before);
  type Row = { id: number; user_id: string | null; kind: ClanMessage["kind"]; body: string; data: ClanMessage["bet"]; deleted: boolean; created_at: string; profiles: { username: string } | null };
  const [page, muted] = await Promise.all([
    q.order("id", { ascending: false }).limit(CHAT_PAGE).then((r) => rows<Row>(r)),
    admin.from("mutes").select("muted").eq("user_id", user.id).then((r) => new Set(rows<{ muted: string }>(r).map((m) => m.muted))),
  ]);
  const newest = page[0]?.id ?? 0;
  if (!before && newest > me.last_read) await admin.from("clan_members").update({ last_read: newest }).eq("clan_id", clanId).eq("user_id", user.id);
  return {
    more: page.length === CHAT_PAGE,
    messages: page
      .filter((m) => m.kind === "news" || !m.user_id || !muted.has(m.user_id))
      .reverse()
      .map((m) => ({
        id: m.id, userId: m.user_id, username: m.profiles?.username ?? "", mine: m.user_id === user.id, kind: m.kind, body: m.body, bet: m.data, deleted: m.deleted, at: Date.parse(m.created_at),
      })),
  };
}

export async function sendClanMessage(clanId: string, kind: "text" | "emote", body: string): Promise<Done<number>> {
  const text = String(body ?? "").trim().slice(0, 500);
  if (!text || (kind === "emote" ? !emoteById(text) : kind !== "text")) return { ok: false, error: "Write a message first." };
  if (kind === "emote" && packFor(text)) {
    const user = await currentUser();
    if (!user || !(await ownsEmote(createAdminClient(), user.id, text))) return { ok: false, error: "This emote is part of a pack from the gem shop." };
  }
  return call<number>("post_clan_message", { p_clan: clanId, p_kind: kind, p_body: kind === "text" ? clean(text) : text, p_data: null });
}

/** Shares one of the player's own bets: the picks and odds, never the stake. */
export async function shareBet(clanId: string, betId: string): Promise<Done<number>> {
  const user = await currentUser();
  if (!user || !isId(betId)) return { ok: false, error: clanError("not_signed_in") };
  const { data } = await createAdminClient()
    .from("bets")
    .select("total_odds, bet_legs(market_id, selection_id, label, market_name, match_label, odds, matches(provider_id))")
    .eq("id", betId)
    .eq("user_id", user.id)
    .maybeSingle();
  const bet = data as unknown as {
    total_odds: number;
    bet_legs: { market_id: string; selection_id: string; label: string | null; market_name: string | null; match_label: string | null; odds: number; matches: { provider_id: string } | null }[];
  } | null;
  if (!bet) return { ok: false, error: "That bet isn't available." };
  const legs: SharedLeg[] = bet.bet_legs.map((l) => ({
    matchId: l.matches?.provider_id ?? "", marketId: l.market_id, selectionId: l.selection_id, label: l.label ?? "", marketName: l.market_name ?? "", matchLabel: l.match_label ?? "", odds: Number(l.odds),
  }));
  return call<number>("post_clan_message", { p_clan: clanId, p_kind: "bet", p_body: "", p_data: { odds: Number(bet.total_odds), legs } });
}

export async function deleteClanMessage(messageId: number): Promise<Done> {
  return call("delete_clan_message", { p_message: messageId });
}

export async function reportClanMessage(messageId: number): Promise<Done> {
  return call("report_clan_message", { p_message: messageId });
}

export interface ClanRank extends ClanFace {
  place: number;
  country: string | null;
  placed: number;
  won: number;
  mine: boolean;
}

export async function loadClanRanking(by: "trophies" | "bets", country: string | null): Promise<ClanRank[]> {
  const admin = createAdminClient();
  const user = await currentUser();
  type Row = CrestLook & { place: number; clan_id: string; name: string; country: string | null; xp: number; trophies: number; members: number; placed: number; won: number };
  const [list, mine] = await Promise.all([
    admin.rpc("clan_leaderboard", { p_country: country, p_by: by === "bets" ? "bets" : "trophies", p_limit: 100 }).then((r) => rows<Row>(r)),
    user ? admin.from("clan_members").select("clan_id").eq("user_id", user.id).then((r) => new Set(rows<{ clan_id: string }>(r).map((m) => m.clan_id))) : new Set<string>(),
  ]);
  return list.map((r) => ({
    id: r.clan_id, place: Number(r.place), name: r.name, country: r.country, shape: r.shape, symbol: r.symbol, colour: r.colour, trophies: r.trophies,
    members: Number(r.members), level: clanLevel(r.xp).level, placed: Number(r.placed), won: Number(r.won), mine: mine.has(r.clan_id),
  }));
}
