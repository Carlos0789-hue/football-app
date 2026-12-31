import type { CardFace } from "@/components/card/PlayerCard";
import { USERNAME } from "@/lib/auth/age";
import { RANKS, standing } from "@/lib/card/ranks";
import { START_SCORE } from "@/lib/card/stats";
import { createAdminClient } from "@/lib/supabase/admin";

export interface Inviter {
  /** Null when the link names nobody we know. */
  username: string | null;
  face: CardFace;
  /** The card design from the gem shop, if they wear one. */
  effect: string | null;
}

const starter = (name: string): CardFace => ({ rank: 0, number: RANKS[0].number, shirtName: name, shirtNumber: 10, jersey: "black", logo: "futero" });

/** The player behind an invite link, with their public card. Never fails: a broken link still leads to Futero. */
export async function loadInviter(raw: string): Promise<Inviter> {
  const nobody: Inviter = { username: null, face: starter("Futero"), effect: null };
  const username = raw.toLowerCase();
  if (!USERNAME.test(username)) return nobody;
  try {
    const admin = createAdminClient();
    const { data: profile } = await admin.from("profiles").select("id, username").eq("username", username).maybeSingle();
    if (!profile) return nobody;
    const [card, looks, place] = await Promise.all([
      admin.from("player_cards").select("shirt_name, shirt_number, score, active_team").eq("user_id", profile.id).maybeSingle(),
      admin.rpc("looks_for", { p_names: [username] }),
      admin.rpc("card_standing", { p_user: profile.id }),
    ]);
    const c = card.data as { shirt_name: string; shirt_number: number; score: number; active_team: string | null } | null;
    if (!c) return { username, face: starter(username), effect: null };
    const { data: team } = c.active_team ? await admin.from("teams").select("jersey, logo").eq("id", c.active_team).maybeSingle() : { data: null };
    const s = (place.data as { place: number; total: number }[] | null)?.[0];
    const rank = s ? standing(Number(s.place), Number(s.total), Number(c.score) > START_SCORE) : { rank: 0, number: RANKS[0].number };
    return {
      username,
      effect: (looks.data as { effect: string | null }[] | null)?.[0]?.effect ?? null,
      face: {
        rank: rank.rank,
        number: rank.number,
        shirtName: c.shirt_name,
        shirtNumber: c.shirt_number,
        jersey: (team?.jersey as string | undefined) ?? "black",
        logo: (team?.logo as string | undefined) ?? "futero",
      },
    };
  } catch {
    return nobody;
  }
}
