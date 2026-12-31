import { dayKey } from "../data/legs";
import { rng } from "../data/simulate";
import { DAILY_BETS_FREE } from "../limits";
import { HARDEST_COINS, HARDEST_TASK, ODDS_TASKS, SPECIAL_COINS, SPECIAL_LEVEL, TEAM_TASK } from "./config";
import { gameweek, openGameweek } from "./gameweeks";
import { allFootballers, type Footballer } from "./players";

/**
 * A promo lasts two gameweeks. It brings three special cards and three gem
 * editions, all named and shown up front: no packs, nothing random for the player.
 *
 * Special cards are stronger and can only be earned with a challenge, never
 * bought, because they earn coins. Gem editions only change how a footballer the
 * player already owns looks: same rating, points and coins as the normal card.
 */
export interface PromoChallenge {
  /** "win_bets" counts won bets, "team_points" adds up the promo's finished gameweeks. */
  id: "win_bets" | "team_points";
  title: string;
  target: number;
  /** Lowest total odds that count, for "win_bets". */
  minOdds: number;
  /** Level needed to collect the card. */
  level: number;
}

export interface PromoCard {
  /** Card id: "p3~arsenal-14". */
  id: string;
  playerId: string;
  rating: number;
  challenge: PromoChallenge;
  /** Multiplies the coins from this card's points. */
  multiplier: number;
}

export interface GemEdition {
  /** Edition id: "e3~arsenal-14". It is a look, not a card: cardById doesn't know it. */
  id: string;
  playerId: string;
}

export interface Promo {
  number: number;
  name: string;
  /** Counts results from `from` (ms) until the promo ends. */
  from: number;
  until: number;
  /** Gameweeks that finish while the promo runs. */
  gameweeks: number[];
  cards: PromoCard[];
  editions: GemEdition[];
}

const THEMES = ["Cold Nights", "Derby Season", "Underdogs", "Night Shift", "Record Breakers", "Spring Chase", "Iron Defence", "Late Winners", "Title Race", "Final Whistle"];
/** Promo 1 has one gameweek instead of two, so it asks for half. */
const scaled = (full: number, gameweeks: number) => Math.ceil((full * gameweeks) / 2);

function winBets(odds: number, wins: number, level: number): PromoChallenge {
  return { id: "win_bets", title: `Win ${wins} bets at ${odds.toFixed(2)}+`, target: wins, minOdds: odds, level };
}

function teamPoints(points: number): PromoChallenge {
  return { id: "team_points", title: `Score ${points} team points`, target: points, minOdds: 0, level: SPECIAL_LEVEL };
}

const BOOST = 3;

const cache = new Map<number, Promo>();

export function promo(n: number): Promo | undefined {
  const last = gameweek(n * 2) ?? gameweek(n * 2 - 1);
  if (n < 1 || !last) return undefined;
  const known = cache.get(n);
  if (known) return known;
  const r = rng(`promo:${n}`);
  const used = new Set<string>();
  const pick = (min: number, max: number): Footballer => {
    const list = allFootballers().filter((p) => p.rating >= min && p.rating <= max && p.age <= 31 && !used.has(p.clubId));
    const p = list[Math.floor(r() * list.length)];
    used.add(p.clubId);
    return p;
  };
  const card = (p: Footballer, challenge: PromoChallenge, multiplier = SPECIAL_COINS): PromoCard => ({ id: `p${n}~${p.id}`, playerId: p.id, rating: Math.min(99, p.rating + BOOST), challenge, multiplier });
  const edition = (p: Footballer): GemEdition => ({ id: `e${n}~${p.id}`, playerId: p.id });
  const weeks = [n * 2 - 2, n * 2 - 1].filter((g) => g > 0);
  const odds = ODDS_TASKS[(n - 1) % ODDS_TASKS.length];
  const made: Promo = {
    number: n,
    name: THEMES[(n - 1) % THEMES.length],
    from: gameweek(n * 2 - 2)?.deadline ?? 0,
    until: last.deadline,
    gameweeks: weeks,
    cards: [
      card(pick(84, 87), winBets(HARDEST_TASK.odds, scaled(HARDEST_TASK.wins, weeks.length), HARDEST_TASK.level), HARDEST_COINS),
      card(pick(81, 83), winBets(odds.odds, scaled(odds.wins, weeks.length), SPECIAL_LEVEL)),
      card(pick(78, 80), teamPoints(scaled(TEAM_TASK.points, weeks.length))),
    ],
    // One for every kind of team: a star, a strong player and an affordable one.
    editions: [edition(pick(88, 92)), edition(pick(80, 84)), edition(pick(70, 75))],
  };
  cache.set(n, made);
  return made;
}

/** The promo running now: it follows the gameweek that is open for changes. */
export function currentPromo(now: number): Promo | undefined {
  const open = openGameweek(now);
  return open && promo(Math.ceil(open.number / 2));
}

export interface PlacedBet {
  odds: number;
  won: boolean;
  placedAt: number;
  settledAt: number | null;
}

/**
 * Won bets that count for a promo: at `minOdds` or higher, placed and settled while it
 * runs, and among the first DAILY_BETS_FREE bets of their Madrid day. `bets` must hold
 * every bet from the day the promo started, also lost and open ones: they use up a place.
 */
export function promoWins(bets: PlacedBet[], p: Pick<Promo, "from" | "until">, minOdds: number): number {
  const perDay = new Map<string, number>();
  let wins = 0;
  for (const b of [...bets].sort((x, y) => x.placedAt - y.placedAt)) {
    const day = dayKey(b.placedAt);
    const nth = (perDay.get(day) ?? 0) + 1;
    perDay.set(day, nth);
    if (nth <= DAILY_BETS_FREE && b.won && b.odds >= minOdds && b.placedAt >= p.from && b.settledAt !== null && b.settledAt < p.until) wins++;
  }
  return wins;
}
