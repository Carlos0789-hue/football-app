import type { createAdminClient } from "@/lib/supabase/admin";
import { packFor } from "../social/emotes";

/** Whether a player may send an emote: the free ones always, pack emotes once they own the pack. */
export async function ownsEmote(admin: ReturnType<typeof createAdminClient>, userId: string, emoteId: string): Promise<boolean> {
  const pack = packFor(emoteId);
  if (!pack) return true;
  const { data } = await admin.from("gem_items").select("item").eq("user_id", userId).eq("item", pack).maybeSingle();
  return !!data;
}
