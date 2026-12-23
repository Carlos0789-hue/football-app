import { gameweeks, isOver, type Gameweek } from "./gameweeks";
import { gameweekPerformances, matchPoints } from "./performance";
import { allFootballers, type Footballer, type Position } from "./players";

/**
 * Prices and ratings follow real form (Carl, Dec 23). When a gameweek is over,
 * each footballer's points in their club's last five matches are compared with
 * what others in their position and price range scored. A price moves at most 5%
 * a gameweek and stays within 30% of the market value it started from.
 */
export const FORM_MATCHES = 5;
/** Too few matches say little, so prices hold still until a club has played three. */
const LEAST_MATCHES = 3;
export const MAX_MOVE = 0.05;
export const MAX_DRIFT = 0.3;
/** Price change per point a match above or below expectation; small gaps don't count. */
const MOVE_PER_POINT = 0.02;
const AS_EXPECTED = 0.5;
/** How many footballers ranked just above and below set the expectation. */
const PEERS = 20;
/** Matches the curve market values follow: one rating point is about 16%. */
const VALUE_PER_RATING = 0.163;

export interface MarketFootballer extends Footballer {
  /** Price change after the last finished gameweek, in percent. */
  change: number;
}

export function priceMove(average: number, expected: number): number {
  const gap = average - expected;
  if (Math.abs(gap) < AS_EXPECTED) return 0;
  return Math.max(-MAX_MOVE, Math.min(MAX_MOVE, gap * MOVE_PER_POINT));
}

/** The next price for a footballer whose starting price is `base`. */
export function nextPrice(price: number, base: number, move: number): number {
  return Math.round(Math.max(base * (1 - MAX_DRIFT), Math.min(base * (1 + MAX_DRIFT), price * (1 + move))));
}

function ratingAt(base: Footballer, price: number): number {
  return Math.max(1, Math.min(99, Math.round(base.rating + Math.log(price / base.price) / VALUE_PER_RATING)));
}

/** Points per club match for every footballer, with 0 for matches they missed. */
function clubMatchPoints(g: Gameweek, position: Map<string, Position>): { played: Map<string, number>; points: Map<string, number> } {
  const played = new Map<string, number>();
  for (const f of g.fixtures) for (const id of [f.homeId, f.awayId]) played.set(id, (played.get(id) ?? 0) + 1);
  const points = new Map<string, number>();
  for (const [id, list] of gameweekPerformances(g, Infinity)) points.set(id, list.reduce((s, p) => s + matchPoints(p, position.get(id) ?? "MID"), 0));
  return { played, points };
}

const books: MarketFootballer[][] = [];

/** The market after the first `n` gameweeks. */
function book(n: number): MarketFootballer[] {
  if (books[n]) return books[n];
  const base = allFootballers();
  if (n === 0) return (books[0] = base.map((p) => ({ ...p, change: 0 })));
  const before = book(n - 1);
  const position = new Map(base.map((p) => [p.id, p.position]));

  // Points per match over the club's latest gameweeks, up to about five matches.
  const weeks = gameweeks().slice(0, n).reverse();
  const matches = new Map<string, number>();
  const total = new Map<string, number>();
  const clubOf = new Map(base.map((p) => [p.id, p.clubId]));
  for (const g of weeks) {
    const w = clubMatchPoints(g, position);
    const counts = new Set([...w.played.keys()].filter((club) => (matches.get(club) ?? 0) < FORM_MATCHES));
    if (!counts.size) break;
    for (const [id, pts] of w.points) if (counts.has(clubOf.get(id)!)) total.set(id, (total.get(id) ?? 0) + pts);
    for (const club of counts) matches.set(club, (matches.get(club) ?? 0) + w.played.get(club)!);
  }
  const average = (p: Footballer) => (total.get(p.id) ?? 0) / Math.max(1, matches.get(p.clubId) ?? 0);

  const expected = new Map<string, number>();
  for (const pos of ["GK", "DEF", "MID", "FWD"] as const) {
    const ranked = before.filter((p) => p.position === pos).sort((a, b) => b.price - a.price);
    ranked.forEach((p, i) => {
      const peers = ranked.slice(Math.max(0, i - PEERS), i + PEERS + 1).filter((x) => x !== p);
      expected.set(p.id, peers.reduce((s, x) => s + average(x), 0) / peers.length);
    });
  }

  return (books[n] = before.map((p, i) => {
    const enough = (matches.get(p.clubId) ?? 0) >= LEAST_MATCHES;
    const price = enough ? nextPrice(p.price, base[i].price, priceMove(average(p), expected.get(p.id)!)) : p.price;
    return { ...p, price, rating: ratingAt(base[i], price), change: Math.round((price / p.price - 1) * 1_000) / 10 };
  }));
}

/** Every footballer at today's price and rating. */
export function marketNow(now: number): MarketFootballer[] {
  const weeks = gameweeks();
  let n = 0;
  while (n < weeks.length && isOver(weeks[n], now)) n++;
  return book(n);
}

const index = new WeakMap<MarketFootballer[], Map<string, MarketFootballer>>();
export function marketFootballer(id: string, now: number): MarketFootballer | undefined {
  const list = marketNow(now);
  let map = index.get(list);
  if (!map) index.set(list, (map = new Map(list.map((p) => [p.id, p]))));
  return map.get(id);
}
