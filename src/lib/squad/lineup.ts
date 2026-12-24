import { BENCH_SIZE, CHEMISTRY_BONUS, COINS_PER_POINT, SPECIAL_BONUS_CAP, WEEKLY_COIN_CAP } from "./config";
import { matchPoints, type Performance } from "./performance";
import { footballerById, type Footballer, type Position } from "./players";
import { promo } from "./promos";

export const FORMATIONS = {
  "4-3-3": [4, 3, 3],
  "4-4-2": [4, 4, 2],
  "3-5-2": [3, 5, 2],
  "3-4-3": [3, 4, 3],
  "4-5-1": [4, 5, 1],
  "5-3-2": [5, 3, 2],
  "5-4-1": [5, 4, 1],
} as const;
export type Formation = keyof typeof FORMATIONS;
export const isFormation = (f: string): f is Formation => Object.hasOwn(FORMATIONS, f);

/** Positions of the eleven places, goalkeeper first. */
export function slots(f: Formation): Position[] {
  const [d, m, a] = FORMATIONS[f];
  return ["GK", ...Array<Position>(d).fill("DEF"), ...Array<Position>(m).fill("MID"), ...Array<Position>(a).fill("FWD")];
}

/** A footballer's card. Special cards have a higher rating and multiply their coins. */
export interface Card extends Footballer {
  cardId: string;
  playerId: string;
  /** The promo a special card came from. */
  special: string | null;
  /** Multiplies the coins from this card's points: 1 for normal cards. */
  multiplier: number;
}

/** Card ids are a footballer's id, or "p3~id" for the special card of promo 3. */
export function cardById(cardId: string): Card | undefined {
  const [tag, playerId] = cardId.includes("~") ? cardId.split("~") : [null, cardId];
  const p = footballerById(playerId);
  if (!p) return undefined;
  if (!tag) return { ...p, cardId, playerId, special: null, multiplier: 1 };
  const from = promo(Number(tag.slice(1)));
  const special = from?.cards.find((c) => c.id === cardId);
  return from && special && { ...p, rating: special.rating, cardId, playerId, special: from.name, multiplier: special.multiplier };
}

export interface Lineup {
  formation: Formation;
  /** Eleven card ids in slot order; "" is an empty place. */
  starters: string[];
  /** Up to five, in the order they come on. */
  bench: string[];
  captain: string | null;
}

export const EMPTY_LINEUP: Lineup = { formation: "4-3-3", starters: Array(11).fill(""), bench: [], captain: null };

export type LineupError = "bad_formation" | "bad_size" | "not_owned" | "wrong_position" | "same_player" | "bad_captain";

export function checkLineup(l: Lineup, owned: string[]): LineupError | null {
  if (!isFormation(l.formation)) return "bad_formation";
  if (l.starters.length !== 11 || l.bench.length > BENCH_SIZE) return "bad_size";
  const used = [...l.starters, ...l.bench].filter(Boolean);
  if (used.some((id) => !owned.includes(id))) return "not_owned";
  const cards = used.map(cardById);
  if (cards.some((c) => !c)) return "not_owned";
  // The normal and the special card of one footballer can't play together.
  if (new Set(cards.map((c) => c!.playerId)).size !== used.length) return "same_player";
  const places = slots(l.formation);
  if (l.starters.some((id, i) => id && cardById(id)!.position !== places[i])) return "wrong_position";
  if (l.captain && !l.starters.includes(l.captain)) return "bad_captain";
  return null;
}

/** Puts a new card where it is useful: an empty place in its position, then the bench. */
export function placeCard(l: Lineup, cardId: string, slot?: number): Lineup {
  const card = cardById(cardId);
  const inUse = [...l.starters, ...l.bench].filter(Boolean);
  if (!card || inUse.some((id) => cardById(id)?.playerId === card.playerId)) return l;
  const places = slots(l.formation);
  const free = slot !== undefined && !l.starters[slot] && places[slot] === card.position ? slot : l.starters.findIndex((id, i) => !id && places[i] === card.position);
  if (free >= 0) return { ...l, starters: l.starters.map((id, i) => (i === free ? cardId : id)), captain: l.captain ?? cardId };
  return l.bench.length < BENCH_SIZE ? { ...l, bench: [...l.bench, cardId] } : l;
}

/** Swaps a starter for another owned card of the same position; the starter takes its place on the bench. */
export function swapCard(l: Lineup, slot: number, cardId: string): Lineup {
  const out = l.starters[slot];
  const incoming = cardById(cardId);
  if (!incoming || slots(l.formation)[slot] !== incoming.position || l.starters.includes(cardId)) return l;
  const starters = l.starters.map((id, i) => (i === slot ? cardId : id));
  let bench = l.bench.includes(cardId) ? l.bench.map((id) => (id === cardId ? out : id)).filter(Boolean) : [...l.bench];
  if (out && !bench.includes(out) && bench.length < BENCH_SIZE) bench.push(out);
  // The other version of the same footballer leaves the bench.
  bench = bench.filter((id) => cardById(id)?.playerId !== incoming.playerId);
  return { ...l, starters, bench, captain: l.captain === out || !l.captain ? cardId : l.captain };
}

/** The best-rated outfield starter: a sensible captain when the old one leaves. */
function nextCaptain(starters: string[]): string | null {
  const rating = (id: string) => (cardById(id)?.rating ?? 0) - (cardById(id)?.position === "GK" ? 100 : 0);
  return [...starters].filter(Boolean).sort((a, b) => rating(b) - rating(a))[0] ?? null;
}

export function removeCard(l: Lineup, cardId: string): Lineup {
  const starters = l.starters.map((id) => (id === cardId ? "" : id));
  return { ...l, starters, bench: l.bench.filter((id) => id !== cardId), captain: l.captain === cardId ? nextCaptain(starters) : l.captain };
}

/** Changes the formation, keeping as many starters as fit. The rest go to the bench if there is room. */
export function changeFormation(l: Lineup, formation: Formation): Lineup {
  const waiting = l.starters.filter(Boolean);
  const starters = slots(formation).map((pos) => {
    const i = waiting.findIndex((id) => cardById(id)?.position === pos);
    return i < 0 ? "" : waiting.splice(i, 1)[0];
  });
  const bench = [...l.bench];
  // Someone on the bench may fit a new place.
  slots(formation).forEach((pos, i) => {
    if (starters[i]) return;
    const b = bench.findIndex((id) => cardById(id)?.position === pos);
    if (b >= 0) starters[i] = bench.splice(b, 1)[0];
  });
  bench.push(...waiting.slice(0, BENCH_SIZE - bench.length));
  return { formation, starters, bench, captain: l.captain && starters.includes(l.captain) ? l.captain : nextCaptain(starters) };
}

/**
 * Chemistry, 0 to 3 for each starter, up to 33 for the eleven. Clubmates count
 * most (2, 3 or 4 from one club), then countrymen (3 or 5), then the league (4).
 */
export function chemistry(starters: string[]): { total: number; byCard: Record<string, number> } {
  const cards = starters.map((id) => (id ? cardById(id) : undefined)).filter((c) => c !== undefined);
  const count = (key: "clubId" | "leagueId" | "nation", value: string) => cards.filter((c) => c[key] === value).length;
  const step = (n: number, at: number[]) => at.filter((x) => n >= x).length;
  const byCard: Record<string, number> = {};
  let total = 0;
  for (const c of cards) {
    const v = Math.min(3, step(count("clubId", c.clubId), [2, 3, 4]) + step(count("leagueId", c.leagueId), [4]) + step(count("nation", c.nation), [3, 5]));
    byCard[c.cardId] = v;
    total += v;
  }
  return { total, byCard };
}

export interface CardScore {
  cardId: string;
  points: number;
  minutes: number;
  goals: number;
  assists: number;
  captain: boolean;
  /** "on" came in for someone who didn't play, "off" was replaced. */
  sub?: "on" | "off";
}

export interface TeamScore {
  points: number;
  chemistry: number;
  chemistryPoints: number;
  coins: number;
  /** Part of `coins` that came from special cards' multipliers. */
  bonusCoins: number;
  cards: CardScore[];
}

/** Which bench cards come on for starters who didn't play a minute, once the gameweek is over. */
function autoSubs(l: Lineup, played: (cardId: string) => boolean): { off: string; on: string }[] {
  const out: { off: string; on: string }[] = [];
  const bench = l.bench.filter(played);
  const field = l.starters.filter(Boolean);
  const count = (pos: Position) => field.filter((id) => cardById(id)?.position === pos).length;
  for (const id of l.starters) {
    if (!id || played(id)) continue;
    const pos = cardById(id)?.position;
    const i = bench.findIndex((b) => {
      const p = cardById(b)?.position;
      if (p === pos) return true;
      if (p === "GK" || pos === "GK") return false;
      // Keep at least three defenders, two midfielders and one forward.
      const least = { DEF: 3, MID: 2, FWD: 1 }[pos as "DEF" | "MID" | "FWD"];
      return count(pos!) - 1 >= least;
    });
    if (i < 0) continue;
    const on = bench.splice(i, 1)[0];
    field[field.indexOf(id)] = on;
    out.push({ off: id, on });
  }
  return out;
}

/** Scores a line-up. Substitutes come on only when the gameweek is over. */
export function scoreLineup(l: Lineup, performances: Map<string, Performance[]>, over: boolean): TeamScore {
  const perfs = (cardId: string) => performances.get(cardById(cardId)?.playerId ?? "") ?? [];
  const minutes = (cardId: string) => perfs(cardId).reduce((s, p) => s + p.minutes, 0);
  const subs = over ? autoSubs(l, (id) => minutes(id) > 0) : [];
  const chem = chemistry(l.starters);
  const boost = 1 + (chem.total / 33) * CHEMISTRY_BONUS;

  let plain = 0;
  let extra = 0;
  const line = (cardId: string, sub?: CardScore["sub"]): CardScore => {
    const position = cardById(cardId)?.position ?? "MID";
    const list = perfs(cardId);
    const captain = l.captain === cardId;
    return {
      cardId,
      points: list.reduce((s, p) => s + matchPoints(p, position), 0) * (captain ? 2 : 1),
      minutes: minutes(cardId),
      goals: list.reduce((s, p) => s + p.goals, 0),
      assists: list.reduce((s, p) => s + p.assists, 0),
      captain,
      sub,
    };
  };
  const cards = [
    ...l.starters.filter(Boolean).map((id) => line(id, subs.some((s) => s.off === id) ? "off" : undefined)),
    ...subs.map((s) => line(s.on, "on")),
  ];
  for (const c of cards) {
    plain += c.points;
    // A bad match costs a special card no more than a normal one.
    extra += Math.max(0, c.points) * ((cardById(c.cardId)?.multiplier ?? 1) - 1);
  }
  const toCoins = (p: number, cap: number) => Math.max(0, Math.min(cap, Math.round(p * COINS_PER_POINT * boost)));
  const bonusCoins = toCoins(extra, SPECIAL_BONUS_CAP);
  const points = plain > 0 ? Math.round(plain * boost) : plain;
  return {
    points,
    chemistry: chem.total,
    chemistryPoints: points - plain,
    coins: toCoins(plain, WEEKLY_COIN_CAP) + bonusCoins,
    bonusCoins,
    cards,
  };
}
