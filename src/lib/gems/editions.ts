import { currentPromo, promo } from "../squad/promos";
import { footballerById } from "../squad/players";
import type { createAdminClient } from "@/lib/supabase/admin";
import { editionItems, editionLook, type EditionLook, type GemItem } from "./catalog";

/** Editions on sale: only the running promo's. */
export function editionsOnSale(now: number): { name: string; until: number; items: GemItem[] } | null {
  const p = currentPromo(now);
  return p ? { name: p.name, until: p.until, items: editionItems(p, (id) => footballerById(id)?.shortName ?? "Footballer") } : null;
}

/** An edition from any promo, running or over, e.g. "e3~arsenal-14". */
export function editionById(id: string): { playerId: string; look: EditionLook; item: GemItem } | null {
  const n = /^e(\d{1,4})~/.exec(id)?.[1];
  const p = n ? promo(Number(n)) : undefined;
  const look = p && editionLook(p, id);
  if (!p || !look) return null;
  const at = p.editions.findIndex((e) => e.id === id);
  return { playerId: p.editions[at].playerId, look, item: editionItems(p, (x) => footballerById(x)?.shortName ?? "Footballer")[at] };
}

/** The edition each footballer wears in a player's team. The newest one wins. */
export async function readEditions(admin: ReturnType<typeof createAdminClient>, userId: string): Promise<Map<string, EditionLook>> {
  const { data, error } = await admin.from("gem_items").select("item").eq("user_id", userId).like("item", "edition:%").order("bought_at");
  // A look is never worth breaking the team screen for.
  if (error) return new Map();
  return new Map(
    ((data ?? []) as { item: string }[]).flatMap((r) => {
      const e = editionById(r.item.slice("edition:".length));
      return e ? [[e.playerId, e.look] as const] : [];
    }),
  );
}
