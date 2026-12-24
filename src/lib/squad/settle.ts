import type { createAdminClient } from "../supabase/admin";
import { isOver, lockedGameweeks } from "./gameweeks";
import { EMPTY_LINEUP, isFormation, scoreLineup, type Lineup } from "./lineup";
import { gameweekPerformances } from "./performance";

/** Server-only: scoring that needs the secret-key client. */
export type Admin = ReturnType<typeof createAdminClient>;

export interface LineupRow {
  formation: string;
  starters: string[];
  bench: string[];
  captain: string | null;
}

export function toLineup(r: LineupRow | null | undefined): Lineup {
  if (!r || !isFormation(r.formation)) return EMPTY_LINEUP;
  return { formation: r.formation, starters: r.starters, bench: r.bench, captain: r.captain };
}

const SCORE_REFRESH_SECONDS = 120;
const BATCH = 500;

/**
 * Brings every gameweek that isn't final up to date for all teams, and pays the
 * weekly coins once a gameweek is over. Runs when anyone opens team mode
 * or a season closes, so no scheduled job is needed; the database lets one request at a time do the work.
 */
export async function refreshScores(admin: Admin, now: number) {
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
