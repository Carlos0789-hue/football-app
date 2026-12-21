import type { Market, Selection } from "../engine/pricing";
import type { SlipLeg } from "@/state/store";
import { CLUBS } from "./clubs";
import type { Fixture } from "./fixtures";

/** Swap "Home"/"Away" in a label for the club codes, so a slip reads "RMA" not "Home". */
export function selectionLabel(f: Fixture, s: Selection): string {
  const h = CLUBS[f.homeId];
  const a = CLUBS[f.awayId];
  return s.label.replace(/^Home\b/, h.name).replace(/^Away\b/, a.name).replace(/\bor away$/, `or ${a.name}`).replace(/^Draw or away$/, `Draw or ${a.name}`).replace(/^Home or draw$/, `${h.name} or draw`);
}

export function legFor(f: Fixture, m: Market, s: Selection): SlipLeg {
  const h = CLUBS[f.homeId];
  const a = CLUBS[f.awayId];
  return {
    matchId: f.id,
    marketId: m.id,
    selectionId: s.id.startsWith(f.id) ? s.id : `${f.id}|${s.id}`,
    rule: s.rule,
    odds: s.odds,
    tier: f.tier,
    marketName: m.name,
    label: selectionLabel(f, s),
    matchLabel: `${h.code} – ${a.code}`,
    kickoff: f.kickoff,
  };
}

/** Calendar day of a kick-off in Spain, where the launch focus is. */
export function dayKey(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
}
