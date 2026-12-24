import { rng } from "../data/simulate";
import { HARDEST_COINS, SPECIAL_COINS } from "./config";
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
  id: "win_bets" | "win_odds" | "friend_wins" | "team_points" | "chemistry" | "leagues";
  title: string;
  target: number;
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
const BETTING: PromoChallenge[] = [
  { id: "win_odds", title: "Win a bet at odds of 3.00+", target: 1 },
  { id: "friend_wins", title: "Win 2 friend bets", target: 2 },
];
const TEAM: PromoChallenge[] = [
  { id: "chemistry", title: "Reach 28 chemistry", target: 28 },
  { id: "team_points", title: "Score 50 points in a gameweek", target: 50 },
  { id: "leagues", title: "Field players from all 5 leagues", target: 5 },
];
/** For the strongest card. Hard, but possible with the free number of bets a day. */
const HARDEST: PromoChallenge = { id: "win_bets", title: "Win 12 bets", target: 12 };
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
  const made: Promo = {
    number: n,
    name: THEMES[(n - 1) % THEMES.length],
    from: gameweek(n * 2 - 2)?.deadline ?? 0,
    until: last.deadline,
    gameweeks: [n * 2 - 2, n * 2 - 1].filter((g) => g > 0),
    cards: [
      card(pick(84, 87), HARDEST, HARDEST_COINS),
      card(pick(81, 83), BETTING[(n - 1) % BETTING.length]),
      card(pick(78, 80), TEAM[(n - 1) % TEAM.length]),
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
