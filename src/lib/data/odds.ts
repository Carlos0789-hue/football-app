import { buildMarkets, type Market } from "../engine/pricing";
import { CLUBS } from "./clubs";
import { expectedGoals } from "./competitions";
import { competitionById, type Fixture } from "./fixtures";

const cache = new Map<string, Market[]>();

/**
 * Pre-match markets for a fixture. Player markets need squads from the live
 * feed, so sample fixtures carry no scorer markets yet.
 */
export function marketsFor(f: Fixture): Market[] {
  const hit = cache.get(f.id);
  if (hit) return hit;
  const comp = competitionById(f.competitionId);
  const { lambdaHome, lambdaAway } = expectedGoals(comp, CLUBS[f.homeId], CLUBS[f.awayId]);
  const markets = buildMarkets({
    lambdaHome,
    lambdaAway,
    level: comp.level,
    minute: 0,
    score: { home: 0, away: 0 },
    corners: { expected: 10, sofar: 0 },
    cards: { expected: 4.2, sofar: 0 },
    players: [],
  });
  cache.set(f.id, markets);
  return markets;
}

/** The match result market, for list rows. */
export function resultMarket(f: Fixture): Market | undefined {
  return marketsFor(f).find((m) => m.id === "ft-result");
}
