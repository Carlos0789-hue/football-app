"use server";

import { CLUBS } from "@/lib/data/clubs";
import { fixtureById } from "@/lib/data/fixtures";
import { ownsEmote } from "@/lib/gems/server";
import { emoteById } from "@/lib/social/emotes";
import { clean } from "@/lib/social/filter";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loadChallenges } from "./friends";

async function currentUser() {
  try {
    const { data } = await (await createClient()).auth.getUser();
    return data.user;
  } catch {
    return null;
  }
}

export interface Friend {
  id: string;
  username: string;
  won: number;
  lost: number;
  drawn: number;
  unread: number;
  last: { text: string; at: number; mine: boolean } | null;
  muted: boolean;
}

export interface FriendsData {
  friends: Friend[];
  incoming: { id: string; username: string }[];
  outgoing: { id: string; username: string }[];
}

type SocialError = "not_signed_in" | "unknown_user" | "self_friend" | "rate_limited" | "not_friends" | "empty" | "bad_emote" | "server_error";

function mapError(message: string): SocialError {
  const known: SocialError[] = ["unknown_user", "self_friend", "rate_limited", "not_friends", "empty", "bad_emote"];
  return known.find((k) => message.includes(k)) ?? "server_error";
}

function preview(kind: string, body: string): string {
  if (kind === "emote") return emoteById(body)?.glyph ?? "Emote";
  if (kind === "challenge") return "Challenge";
  return body;
}

export async function loadFriends(): Promise<FriendsData | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [{ data: rows }, { data: mutes }, challenges] = await Promise.all([
    admin.from("friendships").select("user_a, user_b, requested_by, status").or(`user_a.eq.${user.id},user_b.eq.${user.id}`),
    admin.from("mutes").select("muted").eq("user_id", user.id),
    loadChallenges().catch(() => null),
  ]);
  const list = rows ?? [];
  const otherOf = (r: { user_a: string; user_b: string }) => (r.user_a === user.id ? r.user_b : r.user_a);
  const ids = list.map(otherOf);
  const { data: profiles } = ids.length ? await admin.from("profiles").select("id, username").in("id", ids) : { data: [] };
  const name = new Map((profiles ?? []).map((p) => [p.id as string, p.username as string]));
  const muted = new Set((mutes ?? []).map((m) => m.muted as string));

  const accepted = list.filter((r) => r.status === "accepted").map(otherOf);
  // Unread counts and last message per friend (recent messages only).
  const { data: recent } = accepted.length
    ? await admin
        .from("messages")
        .select("sender, recipient, kind, body, created_at, read_at")
        .or(`sender.eq.${user.id},recipient.eq.${user.id}`)
        .order("id", { ascending: false })
        .limit(500)
    : { data: [] };

  const record = new Map<string, { won: number; lost: number; drawn: number }>();
  for (const c of challenges ?? []) {
    const r = record.get(c.opponentName) ?? { won: 0, lost: 0, drawn: 0 };
    if (c.result === "won") r.won++;
    else if (c.result === "lost") r.lost++;
    else if (c.result === "draw") r.drawn++;
    record.set(c.opponentName, r);
  }

  const friends: Friend[] = accepted.map((id) => {
    const msgs = (recent ?? []).filter((m) => m.sender === id || m.recipient === id);
    const lastRow = msgs[0];
    const username = name.get(id) ?? "player";
    return {
      id,
      username,
      ...(record.get(username) ?? { won: 0, lost: 0, drawn: 0 }),
      unread: muted.has(id) ? 0 : msgs.filter((m) => m.sender === id && !m.read_at).length,
      last: lastRow ? { text: preview(lastRow.kind, lastRow.body), at: Date.parse(lastRow.created_at), mine: lastRow.sender === user.id } : null,
      muted: muted.has(id),
    };
  });
  friends.sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0) || a.username.localeCompare(b.username));

  const pending = list.filter((r) => r.status === "pending");
  return {
    friends,
    incoming: pending.filter((r) => r.requested_by !== user.id).map((r) => ({ id: otherOf(r), username: name.get(otherOf(r)) ?? "player" })),
    outgoing: pending.filter((r) => r.requested_by === user.id).map((r) => ({ id: otherOf(r), username: name.get(otherOf(r)) ?? "player" })),
  };
}

export async function unreadCount(): Promise<number> {
  const user = await currentUser();
  if (!user) return 0;
  const admin = createAdminClient();
  const { data: mutes } = await admin.from("mutes").select("muted").eq("user_id", user.id);
  let q = admin.from("messages").select("id", { count: "exact", head: true }).eq("recipient", user.id).is("read_at", null);
  const muted = (mutes ?? []).map((m) => m.muted as string);
  if (muted.length) q = q.not("sender", "in", `(${muted.join(",")})`);
  const { count } = await q;
  return count ?? 0;
}

export async function requestFriend(username: string): Promise<{ ok: true; status: "friends" | "requested" } | { ok: false; error: SocialError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  const { data, error } = await createAdminClient().rpc("request_friend", { p_user: user.id, p_username: username });
  if (error) return { ok: false, error: mapError(error.message) };
  return { ok: true, status: data === "friends" ? "friends" : "requested" };
}

export async function respondFriend(otherId: string, accept: boolean): Promise<boolean> {
  const user = await currentUser();
  if (!user) return false;
  const { error } = await createAdminClient().rpc("respond_friend", { p_user: user.id, p_other: otherId, p_accept: accept });
  return !error;
}

export async function setMuted(otherId: string, muted: boolean): Promise<boolean> {
  const user = await currentUser();
  if (!user) return false;
  const admin = createAdminClient();
  const { error } = muted
    ? await admin.from("mutes").upsert({ user_id: user.id, muted: otherId })
    : await admin.from("mutes").delete().eq("user_id", user.id).eq("muted", otherId);
  return !error;
}

export interface ChatMessage {
  id: number;
  mine: boolean;
  kind: "text" | "emote" | "challenge";
  body: string;
  at: number;
  challenge: {
    id: string;
    matchId: string;
    matchLabel: string;
    kickoff: number;
    stake: number;
    status: "pending" | "accepted" | "declined" | "settled" | "void";
    challengerSideName: string;
    iAmChallenger: boolean;
    result: "won" | "lost" | "draw" | null;
  } | null;
}

export interface ChatData {
  friend: { id: string; username: string; muted: boolean };
  messages: ChatMessage[];
}

export async function loadChat(username: string): Promise<ChatData | { error: "not_signed_in" | "not_friends" }> {
  const user = await currentUser();
  if (!user) return { error: "not_signed_in" };
  const admin = createAdminClient();
  const { data: other } = await admin.from("profiles").select("id, username").eq("username", username.toLowerCase()).maybeSingle();
  if (!other) return { error: "not_friends" };
  const { data: friends } = await admin.rpc("are_friends", { p_a: user.id, p_b: other.id });
  if (!friends) return { error: "not_friends" };

  // Settles finished challenges so the cards in the chat are current.
  await loadChallenges().catch(() => null);

  const [{ data: rows }, { data: mute }] = await Promise.all([
    admin
      .from("messages")
      .select("id, sender, kind, body, created_at, friend_bet, friend_bets(id, challenger, challenger_pick, stake, status, winner, matches(provider_id, kickoff))")
      .or(`and(sender.eq.${user.id},recipient.eq.${other.id}),and(sender.eq.${other.id},recipient.eq.${user.id})`)
      .order("id", { ascending: false })
      .limit(80),
    admin.from("mutes").select("muted").eq("user_id", user.id).eq("muted", other.id).maybeSingle(),
  ]);

  await admin.from("messages").update({ read_at: new Date().toISOString() }).eq("recipient", user.id).eq("sender", other.id).is("read_at", null);

  type Row = {
    id: number;
    sender: string;
    kind: ChatMessage["kind"];
    body: string;
    created_at: string;
    friend_bets: { id: string; challenger: string; challenger_pick: "1" | "2"; stake: number; status: NonNullable<ChatMessage["challenge"]>["status"]; winner: string | null; matches: { provider_id: string; kickoff: string } | null } | null;
  };
  const messages: ChatMessage[] = ((rows ?? []) as unknown as Row[])
    .reverse()
    .map((r) => {
      let challenge: ChatMessage["challenge"] = null;
      const fb = r.friend_bets;
      const f = fb?.matches ? fixtureById(fb.matches.provider_id) : undefined;
      if (fb && f) {
        const home = CLUBS[f.homeId];
        const away = CLUBS[f.awayId];
        challenge = {
          id: fb.id,
          matchId: f.id,
          matchLabel: `${home.name} – ${away.name}`,
          kickoff: f.kickoff,
          stake: fb.stake,
          status: fb.status,
          challengerSideName: fb.challenger_pick === "1" ? home.name : away.name,
          iAmChallenger: fb.challenger === user.id,
          result: fb.status !== "settled" ? null : fb.winner === null ? "draw" : fb.winner === user.id ? "won" : "lost",
        };
      }
      return { id: r.id, mine: r.sender === user.id, kind: r.kind, body: r.body, at: Date.parse(r.created_at), challenge };
    })
    .filter((m) => m.kind !== "challenge" || m.challenge);

  return { friend: { id: other.id, username: other.username, muted: !!mute }, messages };
}

export async function sendMessage(toId: string, kind: "text" | "emote", body: string): Promise<{ ok: true } | { ok: false; error: SocialError }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "not_signed_in" };
  if (kind === "emote" && !emoteById(body)) return { ok: false, error: "bad_emote" };
  const text = body.trim().slice(0, 500);
  const admin = createAdminClient();
  if (kind === "emote" && !(await ownsEmote(admin, user.id, body))) return { ok: false, error: "bad_emote" };
  const { error } = await admin.rpc("send_message", { p_user: user.id, p_to: toId, p_kind: kind, p_body: kind === "text" ? clean(text) : text });
  return error ? { ok: false, error: mapError(error.message) } : { ok: true };
}
