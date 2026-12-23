import { LEAGUE_CLUBS } from "../data/clubs";
import { rng } from "../data/simulate";
import { levelNeeded, START_BUDGET } from "./config";
import { EMPTY_LINEUP, placeCard, slots, type Lineup } from "./lineup";
import { allFootballers, type Footballer, type Position } from "./players";

/**
 * A ready-made first team that fits the starting budget: eleven starters mostly
 * from one league, for chemistry, and four substitutes. Different seeds give
 * different teams.
 */
export function quickPick(seed: string, market: Footballer[] = allFootballers()): { cards: Footballer[]; lineup: Lineup } {
  const r = rng(`quick:${seed}`);
  const leagues = Object.keys(LEAGUE_CLUBS);
  const league = leagues[Math.floor(r() * leagues.length)];
  const places: Position[] = [...slots("4-3-3"), "GK", "DEF", "MID", "FWD"];
  let left = START_BUDGET;
  const cards: Footballer[] = [];
  places.forEach((position, i) => {
    const starter = i < 11;
    const later = places.length - i - 1;
    // Substitutes share what is left; starters vary, so every team has a couple of better players.
    const share = starter ? ((left - 4 * START_BUDGET * 0.02) / (11 - i)) * (0.6 + r() * 1.1) : left / (later + 1);
    const limit = Math.max(1_000, Math.min(share, left - later * 1_000));
    const fits = market
      .filter((p) => p.position === position && p.price <= limit && p.leagueId === league && levelNeeded(p.rating) === 1 && !cards.includes(p))
      .sort((a, b) => b.rating - a.rating || b.price - a.price)
      .slice(0, 4);
    const p = fits[Math.floor(r() * fits.length)];
    cards.push(p);
    left -= p.price;
  });
  let lineup = EMPTY_LINEUP;
  for (const p of cards) lineup = placeCard(lineup, p.id);
  const best = [...cards.slice(0, 11)].sort((a, b) => b.rating - a.rating).find((p) => p.position !== "GK");
  return { cards, lineup: { ...lineup, captain: best?.id ?? lineup.captain } };
}
