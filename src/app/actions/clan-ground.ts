"use server";

import { clanError } from "@/lib/clans/errors";
import { clanItem, MIN_CHIP } from "@/lib/clans/ground";
import { call, currentUser, isId, rows, type Done } from "@/lib/clans/server";
import { CLAN_COLOURS } from "@/lib/card/shop";
import { createAdminClient } from "@/lib/supabase/admin";

export interface GroundItem {
  paid: number;
  price: number;
  done: boolean;
  mine: number;
  /** Everybody who chipped in, most first. */
  by: string[];
}

export interface ClanGround {
  /** Finished stadium stages, 0 to 5. */
  stage: number;
  banner: string | null;
  jersey: string | null;
  colour: string;
  /** By item key; items nobody has paid for yet are left out. */
  items: Record<string, GroundItem>;
  /** The signed-in player's gems. */
  gems: number;
}

export async function loadClanGround(clanId: string): Promise<ClanGround | null> {
  if (!isId(clanId)) return null;
  const user = await currentUser();
  const admin = createAdminClient();
  const [projects, pledges, style, gems] = await Promise.all([
    admin.from("clan_projects").select("item, price, paid, done_at").eq("clan_id", clanId).then((r) => rows<{ item: string; price: number; paid: number; done_at: string | null }>(r)),
    admin
      .from("clan_pledges")
      .select("item, amount, user_id, profiles(username)")
      .eq("clan_id", clanId)
      .order("amount", { ascending: false })
      .then((r) => rows<{ item: string; amount: number; user_id: string; profiles: { username: string } | null }>(r)),
    admin.from("clan_styles").select("banner, jersey, jersey_colour").eq("clan_id", clanId).then((r) => rows<{ banner: string | null; jersey: string | null; jersey_colour: string }>(r)[0]),
    user ? admin.rpc("claim_beta_gems", { p_user: user.id }) : null,
  ]);
  return {
    stage: projects.filter((p) => p.item.startsWith("stadium:") && p.done_at).length,
    banner: style?.banner ?? null,
    jersey: style?.jersey ?? null,
    colour: style?.jersey_colour ?? "black",
    items: Object.fromEntries(
      projects.map((p) => {
        const by = pledges.filter((g) => g.item === p.item);
        return [p.item, { paid: p.paid, price: p.price, done: !!p.done_at, mine: by.find((g) => g.user_id === user?.id)?.amount ?? 0, by: by.map((g) => g.profiles?.username ?? "player") }];
      }),
    ),
    gems: gems?.error ? 0 : ((gems?.data as number | null) ?? 0),
  };
}

/** Chips gems in for a clan item. True when that finished it. */
export async function chipIn(clanId: string, key: string, amount: number): Promise<Done<boolean>> {
  const item = clanItem(key);
  if (!item || !isId(clanId)) return { ok: false, error: clanError("") };
  if (!Number.isInteger(amount) || amount < MIN_CHIP) return { ok: false, error: clanError("bad_amount") };
  return call<boolean>("clan_chip_in", { p_clan: clanId, p_item: item.key, p_price: item.price, p_amount: amount });
}

export async function takeBack(clanId: string, key: string): Promise<Done<number>> {
  if (!clanItem(key) || !isId(clanId)) return { ok: false, error: clanError("") };
  return call<number>("clan_take_back", { p_clan: clanId, p_item: key });
}

export async function dressClan(clanId: string, look: { banner: string | null; jersey: string | null; colour: string }): Promise<Done> {
  if (!isId(clanId) || !CLAN_COLOURS.some((c) => c.id === look.colour)) return { ok: false, error: clanError("") };
  return call("clan_dress", { p_clan: clanId, p_banner: look.banner, p_jersey: look.jersey, p_colour: look.colour });
}
