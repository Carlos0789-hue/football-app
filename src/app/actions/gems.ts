"use server";

import { editionById, editionsOnSale } from "@/lib/gems/editions";
import { onSaleToday } from "@/lib/gems/daily";
import { gemItem, idOf, isLookSlot, type EditionLook, type GemItem, type LookSlot, SPEND_LIMITS } from "@/lib/gems/catalog";
import type { FootballerFace } from "@/components/card/FootballerCard";
import { CLUBS } from "@/lib/data/clubs";
import { tierOf } from "@/lib/squad/players";
import { cardById } from "@/lib/squad/lineup";
import { loadJerseys } from "@/app/actions/card";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface EditionOffer {
  item: GemItem;
  look: EditionLook;
  footballer: { playerId: string } & Omit<FootballerFace, "jersey">;
  /** The footballer is in the player's team right now. */
  inTeam: boolean;
}

export interface Promotion {
  name: string;
  until: number;
  offers: EditionOffer[];
}

export interface GemShopData {
  gems: number;
  /** Ownership keys with the number of limited items. */
  owned: Record<string, number | null>;
  /** How many of each limited item are gone. */
  sold: Record<string, number>;
  wearing: Record<LookSlot, string | null>;
  hideCelebrations: boolean;
  /** The player's own monthly limit for buying gems, in euros. Null: none. */
  limit: { euros: number | null; next: { euros: number | null; at: number } | null };
  promo: Promotion | null;
  username: string;
}

export type GemResult<T = null> = { ok: true; value: T } | { ok: false; error: string };

const FAILED = "Something went wrong. Your gems are safe; try again.";
const SIGNED_OUT = "Your session ended. Sign in again.";
const ERRORS: Record<string, string> = {
  insufficient_gems: "You don't have enough gems.",
  already_owned: "You already own this.",
  sold_out: "Sold out. Someone just got the last one.",
  no_footballer: "Get this footballer in your team first. The edition only changes the look.",
  not_owned: "You don't own this yet.",
};

function fail(error: { message: string }): { ok: false; error: string } {
  const known = Object.keys(ERRORS).find((k) => error.message.includes(k));
  if (!known) console.error("gem shop", error.message);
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

/** This promo's editions, for visitors too. */
export async function loadPromoEditions(): Promise<Promotion | null> {
  return promotion(new Set());
}

function promotion(team: Set<string>): Promotion | null {
  const sale = editionsOnSale(Date.now());
  if (!sale) return null;
  return {
    name: sale.name,
    until: sale.until,
    offers: sale.items.flatMap((item) => {
      const e = editionById(idOf(item.key));
      const f = e && cardById(e.playerId);
      return e && f ? [{ item, look: e.look, footballer: { playerId: e.playerId, tier: tierOf(f.rating), rating: f.rating, position: f.position, name: f.shortName, shirtNumber: f.shirtNumber, club: CLUBS[f.clubId].code }, inTeam: team.has(e.playerId) }] : [];
    }),
  };
}

export async function loadGemShop(): Promise<GemShopData | null> {
  const user = await currentUser();
  if (!user) return null;
  const admin = createAdminClient();
  const [gems, items, stock, looks, squad, profile, limit, jerseys] = await Promise.all([
    admin.rpc("claim_beta_gems", { p_user: user.id }),
    admin.from("gem_items").select("item, serial").eq("user_id", user.id),
    admin.from("gem_stock").select("item, sold"),
    admin.from("player_looks").select("effect, frame, name_style, celebration, hide_celebrations").eq("user_id", user.id).maybeSingle(),
    admin.from("squad_players").select("card").eq("user_id", user.id),
    admin.from("profiles").select("username").eq("id", user.id).single(),
    admin.rpc("gem_limit", { p_user: user.id }),
    loadJerseys(),
  ]);
  for (const r of [gems, items, stock, looks, squad, profile, limit]) if (r.error) throw new Error(r.error.message);
  const l = looks.data;
  const m = (limit.data as { euros: number | null; next_euros: number | null; next_at: string | null }[])[0];
  return {
    gems: gems.data as number,
    owned: {
      // Jerseys the player has earned count as theirs, so nobody pays for one twice.
      ...Object.fromEntries(jerseys.filter((j) => j.offer.kind === "wear").map((j) => [`jersey:${j.id}`, null])),
      ...Object.fromEntries(((items.data ?? []) as { item: string; serial: number | null }[]).map((i) => [i.item, i.serial])),
    },
    sold: Object.fromEntries(((stock.data ?? []) as { item: string; sold: number }[]).map((i) => [i.item, i.sold])),
    wearing: { effect: l?.effect ?? null, frame: l?.frame ?? null, name: l?.name_style ?? null, celebration: l?.celebration ?? null },
    hideCelebrations: l?.hide_celebrations ?? false,
    limit: { euros: m?.euros ?? null, next: m?.next_at ? { euros: m.next_euros, at: Date.parse(m.next_at) } : null },
    promo: promotion(new Set(((squad.data ?? []) as { card: string }[]).map((c) => c.card.split("~").at(-1)!))),
    username: profile.data!.username as string,
  };
}

/** Buys an item. Price, limit and whether it is on sale come from the server's own catalogue. */
export async function buyGemItem(key: string): Promise<GemResult<number | null>> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  const now = Date.now();
  const listed = gemItem(key);
  if (listed && !onSaleToday(key, now)) return { ok: false, error: "The shop has changed. This one isn't on sale today." };
  const item = listed ?? editionsOnSale(now)?.items.find((i) => i.key === key);
  if (!item) return { ok: false, error: key.startsWith("edition:") ? "This promo has ended." : FAILED };
  if (item.always) {
    const mine = (await loadJerseys()).find((j) => `jersey:${j.id}` === key);
    if (!mine) return { ok: false, error: "Create your card first." };
    if (mine.offer.kind === "wear") return { ok: false, error: "You've already earned this jersey." };
  }
  const { data, error } = await createAdminClient().rpc("buy_gem_item", { p_user: user.id, p_item: item.key, p_price: item.price, p_limit: item.limit ?? null });
  return error ? fail(error) : { ok: true, value: data as number | null };
}

/** Puts an owned look on, or takes it off with null. */
export async function wearLook(slot: LookSlot, id: string | null): Promise<GemResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  if (!isLookSlot(slot) || (id !== null && !gemItem(`${slot}:${id}`))) return { ok: false, error: FAILED };
  const { error } = await createAdminClient().rpc("wear_look", { p_user: user.id, p_slot: slot, p_id: id });
  return error ? fail(error) : { ok: true, value: null };
}

/** The emote packs the signed-in player owns. */
export async function myEmotePacks(): Promise<string[]> {
  const user = await currentUser();
  if (!user) return [];
  const { data } = await createAdminClient().from("gem_items").select("item").eq("user_id", user.id).like("item", "emotes:%");
  return ((data ?? []) as { item: string }[]).map((i) => i.item);
}

export interface Celebration {
  winner: string;
  id: string;
  source: "friend" | "duel";
}

/** The newest win celebration the player still has to watch. Each one is handed out once. */
export async function nextCelebration(): Promise<Celebration | null> {
  const user = await currentUser();
  if (!user) return null;
  const { data, error } = await createAdminClient().rpc("next_celebration", { p_user: user.id });
  const c = error ? undefined : (data as { source: "friend" | "duel"; winner: string; celebration: string }[])[0];
  return c && gemItem(`celebration:${c.celebration}`) ? { winner: c.winner, id: c.celebration, source: c.source } : null;
}

export async function setCelebrationsHidden(hide: boolean): Promise<boolean> {
  const user = await currentUser();
  if (!user) return false;
  const { error } = await createAdminClient().rpc("hide_celebrations", { p_user: user.id, p_hide: hide === true });
  return !error;
}

/** Sets the monthly limit for buying gems. Lower counts at once, higher after 24 hours. */
export async function setSpendLimit(limit: number | null): Promise<boolean> {
  const user = await currentUser();
  if (!user || (limit !== null && !(SPEND_LIMITS as readonly number[]).includes(limit))) return false;
  const { error } = await createAdminClient().rpc("set_gem_limit", { p_user: user.id, p_euros: limit });
  return !error;
}
