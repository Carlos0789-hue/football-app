import { rng } from "../data/simulate";
import { gameweek, openGameweek } from "./gameweeks";
import { allFootballers, type Footballer } from "./players";

/**
 * A promo lasts two gameweeks and brings six special cards. Every card is named
 * and shown up front: no packs, nothing random for the player. Cards are earned
 * with a challenge or bought with earned coins. Gem cards come after the beta
 * and will never earn extra coins.
 */
export interface PromoChallenge {
  id: "win_bets" | "win_odds" | "friend_wins" | "team_points" | "chemistry" | "leagues";
  title: string;
  target: number;
}

export type PromoWay = { kind: "challenge"; challenge: PromoChallenge } | { kind: "coins"; price: number } | { kind: "gems" };

export interface PromoCard {
  /** Card id: "p3~arsenal-14". */
  id: string;
  playerId: string;
  rating: number;
  way: PromoWay;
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
}

const THEMES = ["Cold Nights", "Derby Season", "Underdogs", "Night Shift", "Record Breakers", "Spring Chase", "Iron Defence", "Late Winners", "Title Race", "Final Whistle"];
const BETTING: PromoChallenge[] = [
  { id: "win_bets", title: "Win 5 bets", target: 5 },
  { id: "win_odds", title: "Win a bet at odds of 3.00+", target: 1 },
  { id: "friend_wins", title: "Win 2 friend bets", target: 2 },
];
const TEAM: PromoChallenge[] = [
  { id: "chemistry", title: "Reach 28 chemistry", target: 28 },
  { id: "team_points", title: "Score 50 points in a gameweek", target: 50 },
  { id: "leagues", title: "Field players from all 5 leagues", target: 5 },
];
const BOOST = 3;
const PREMIUM = 1.5;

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
  const card = (p: Footballer, way: PromoWay): PromoCard => ({ id: `p${n}~${p.id}`, playerId: p.id, rating: Math.min(99, p.rating + BOOST), way });
  const buyable = (p: Footballer) => card(p, { kind: "coins", price: Math.round((p.price * PREMIUM) / 100) * 100 });
  const made: Promo = {
    number: n,
    name: THEMES[(n - 1) % THEMES.length],
    from: gameweek(n * 2 - 2)?.deadline ?? 0,
    until: last.deadline,
    gameweeks: [n * 2 - 2, n * 2 - 1].filter((g) => g > 0),
    cards: [
      card(pick(81, 85), { kind: "challenge", challenge: BETTING[(n - 1) % BETTING.length] }),
      card(pick(76, 80), { kind: "challenge", challenge: TEAM[(n - 1) % TEAM.length] }),
      buyable(pick(74, 77)),
      buyable(pick(78, 81)),
      buyable(pick(84, 87)),
      card(pick(89, 92), { kind: "gems" }),
    ],
  };
  cache.set(n, made);
  return made;
}

/** The promo running now: it follows the gameweek that is open for changes. */
export function currentPromo(now: number): Promo | undefined {
  const open = openGameweek(now);
  return open && promo(Math.ceil(open.number / 2));
}
