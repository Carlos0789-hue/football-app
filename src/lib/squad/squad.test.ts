import { describe, expect, it } from "vitest";
import { simulateResult } from "../data/simulate";
import { coinPrice, levelNeeded, releaseValue, SPECIAL_BONUS_CAP, START_BUDGET, WEEKLY_COIN_CAP } from "./config";
import { gameweek, gameweeks, gameweeksOfSeason, isOver, lockedGameweeks, openGameweek, seasonGameweeks } from "./gameweeks";
import { cardById, changeFormation, checkLineup, chemistry, EMPTY_LINEUP, FORMATIONS, placeCard, removeCard, scoreLineup, slots, swapCard, type Formation, type Lineup } from "./lineup";
import { gameweekPerformances, matchPerformances, matchPoints, type Performance } from "./performance";
import { allFootballers, clubFootballers, footballerById, tierOf } from "./players";
import { currentPromo, promo, promoWins, type PlacedBet } from "./promos";
import { quickPick } from "./quick-pick";

const perf = (over: Partial<Performance>): Performance => ({
  playerId: "x", fixtureId: "f", minutes: 90, goals: 0, assists: 0, cleanSheet: false, yellow: 0, red: false, best: false, ...over,
});

describe("footballers", () => {
  const all = allFootballers();
  it("has twenty uniquely named footballers per club", () => {
    expect(all.length).toBe(96 * 20);
    expect(new Set(all.map((p) => p.name)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
  });
  it("prices a 200 million footballer at 200K coins", () => {
    expect(coinPrice(200_000_000)).toBe(200_000);
    expect(Math.max(...all.map((p) => p.price))).toBeLessThanOrEqual(200_000);
    expect(all.every((p) => p.price === coinPrice(p.marketValue))).toBe(true);
  });
  it("keeps the very best rare", () => {
    const n = (r: number) => all.filter((p) => p.rating >= r).length;
    expect(n(94)).toBeGreaterThan(0);
    expect(n(94)).toBeLessThan(15);
    expect(n(88)).toBeLessThan(120);
    expect([tierOf(80), tierOf(79), tierOf(69)]).toEqual(["gold", "silver", "bronze"]);
  });
});

describe("gameweeks", () => {
  it("locks at the first kick-off and opens the next one", () => {
    const [g1, g2] = gameweeks();
    expect(gameweeks().map((g) => g.number)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(openGameweek(g1.deadline - 1)?.number).toBe(1);
    expect(openGameweek(g1.deadline)?.number).toBe(2);
    expect(lockedGameweeks(g1.deadline).map((g) => g.number)).toEqual([1]);
    expect(isOver(g1, g1.deadline)).toBe(false);
    expect(isOver(g1, g2.deadline)).toBe(true);
    expect(openGameweek(gameweeks().at(-1)!.deadline)).toBeUndefined();
  });
  it("groups gameweeks into monthly seasons without gaps", () => {
    expect(seasonGameweeks(0).from).toBe(1);
    const feb = seasonGameweeks(Date.UTC(2027, 1, 20));
    expect(feb.from).toBe(seasonGameweeks(Date.UTC(2027, 0, 20)).to + 1);
    const list = gameweeksOfSeason("2027-02")!.map((g) => g.number);
    expect([list[0], list.at(-1)]).toEqual([feb.from, feb.to]);
    expect(gameweeksOfSeason("2026-12")).toBeNull();
  });
});

describe("performances", () => {
  it("add up to the match result", () => {
    for (const f of gameweek(8)!.fixtures) {
      const result = simulateResult(f);
      const list = matchPerformances(f);
      const goals = (club: string) => list.filter((p) => footballerById(p.playerId)!.clubId === club).reduce((s, p) => s + p.goals, 0);
      expect(goals(f.homeId)).toBe(result.ft.home);
      expect(goals(f.awayId)).toBe(result.ft.away);
      expect(list.filter((p) => p.best).length).toBe(1);
      expect(list.reduce((s, p) => s + p.minutes, 0)).toBe(22 * 90);
      expect(list.reduce((s, p) => s + p.assists, 0)).toBeLessThanOrEqual(list.reduce((s, p) => s + p.goals, 0));
    }
  });
  it("give the agreed points", () => {
    expect(matchPoints(perf({ goals: 1 }), "FWD")).toBe(6);
    expect(matchPoints(perf({ goals: 1 }), "MID")).toBe(7);
    expect(matchPoints(perf({ goals: 1, cleanSheet: true }), "DEF")).toBe(12);
    expect(matchPoints(perf({ cleanSheet: true }), "FWD")).toBe(2);
    expect(matchPoints(perf({ minutes: 59, assists: 1, yellow: 1 }), "MID")).toBe(2);
    expect(matchPoints(perf({ red: true, best: true }), "MID")).toBe(2);
    expect(matchPoints(perf({ minutes: 0 }), "GK")).toBe(0);
  });
});

describe("line-ups", () => {
  const { cards, lineup } = quickPick("test");
  const owned = cards.map((c) => c.id);

  it("quick pick always gives a full, legal team within the budget", () => {
    for (let i = 0; i < 200; i++) {
      const q = quickPick(`seed-${i}`);
      expect(q.cards.every(Boolean)).toBe(true);
      expect(new Set(q.cards.map((c) => c.id)).size).toBe(15);
      expect(q.cards.reduce((s, c) => s + c.price, 0)).toBeLessThanOrEqual(START_BUDGET);
      expect(q.cards.every((c) => levelNeeded(c.rating) === 1)).toBe(true);
      expect(checkLineup(q.lineup, q.cards.map((c) => c.id))).toBeNull();
      expect(q.lineup.starters.every(Boolean)).toBe(true);
      expect(q.lineup.bench.length).toBe(4);
    }
  });
  it("rejects cards that aren't owned, out of position or doubled", () => {
    expect(checkLineup(lineup, owned.slice(1))).toBe("not_owned");
    const [gk, ...rest] = lineup.starters;
    expect(checkLineup({ ...lineup, starters: [rest[0], gk, ...rest.slice(1)] }, owned)).toBe("wrong_position");
    expect(checkLineup({ ...lineup, bench: [gk] }, owned)).toBe("same_player");
    expect(checkLineup({ ...lineup, captain: lineup.bench[0] }, owned)).toBe("bad_captain");
    expect(checkLineup({ ...lineup, formation: "9-0-1" as Formation }, owned)).toBe("bad_formation");
    expect(checkLineup({ ...lineup, formation: "toString" as Formation }, owned)).toBe("bad_formation");
    const special = promo(1)!.cards[0];
    const both: Lineup = { ...EMPTY_LINEUP, bench: [special.id, special.playerId] };
    expect(checkLineup(both, both.bench)).toBe("same_player");
  });
  it("stays legal through every formation change, swap and sale", () => {
    let l = lineup;
    for (const f of [...Object.keys(FORMATIONS), "4-3-3"] as Formation[]) {
      l = changeFormation(l, f);
      expect(checkLineup(l, owned)).toBeNull();
      expect(slots(f).length).toBe(11);
    }
    for (const b of lineup.bench) {
      const slot = slots(lineup.formation).findIndex((p) => p === cardById(b)!.position);
      const next = swapCard(lineup, slot, b);
      expect(next.starters[slot]).toBe(b);
      expect(next.bench).toContain(lineup.starters[slot]);
      expect(checkLineup(next, owned)).toBeNull();
    }
    const sold = removeCard(lineup, lineup.captain!);
    expect(sold.starters.filter(Boolean).length).toBe(10);
    expect(cardById(sold.captain!)!.position).not.toBe("GK");
    expect(checkLineup(sold, owned.filter((id) => id !== lineup.captain))).toBeNull();
    expect(placeCard(sold, lineup.captain!).starters.filter(Boolean).length).toBe(11);
  });
  it("gives full chemistry to a one-club eleven and none to strangers", () => {
    const club = clubFootballers("arsenal");
    const eleven = slots("4-4-2").map((pos, i, all) => club.filter((p) => p.position === pos)[all.slice(0, i).filter((x) => x === pos).length].id);
    expect(chemistry(eleven).total).toBe(33);
    expect(chemistry([eleven[0]]).total).toBe(0);
  });
});

describe("scoring", () => {
  const { lineup } = quickPick("score");
  const player = (id: string) => cardById(id)!.playerId;
  const all = (p: Partial<Performance>, except: string[] = []) => new Map([...lineup.starters, ...lineup.bench].filter((id) => !except.includes(id)).map((id) => [player(id), [perf(p)]]));

  it("doubles the captain and adds the chemistry bonus", () => {
    const s = scoreLineup(lineup, all({}), false);
    const plain = 11 * 2 + 2;
    expect(s.points).toBe(Math.round(plain * (1 + (s.chemistry / 33) * 0.1)));
    expect(s.points - s.chemistryPoints).toBe(plain);
  });
  it("brings on a substitute only for someone who didn't play, once the gameweek is over", () => {
    const missing = lineup.starters[1];
    expect(scoreLineup(lineup, all({}, [missing]), false).cards.some((c) => c.sub)).toBe(false);
    const done = scoreLineup(lineup, all({}, [missing]), true);
    const on = done.cards.find((c) => c.sub === "on")!;
    expect(cardById(on.cardId)!.position).toBe("DEF");
    expect(done.cards.find((c) => c.sub === "off")!.cardId).toBe(missing);
    // The goalkeeper is only ever replaced by the other goalkeeper.
    const noKeepers = [lineup.starters[0], ...lineup.bench.filter((id) => cardById(id)!.position === "GK")];
    expect(scoreLineup(lineup, all({}, noKeepers), true).cards.some((c) => c.sub)).toBe(false);
  });
  it("multiplies coins for special cards, never points, and stops at the weekly caps", () => {
    const alone = (id: string): Lineup => placeCard(EMPTY_LINEUP, id);
    expect(promo(1)!.cards.map((c) => cardById(c.id)!.multiplier)).toEqual([3, 2, 2]);
    for (const special of promo(1)!.cards) {
      expect(slots("4-3-3")).toContain(cardById(special.id)!.position);
      const score = (id: string, p: Partial<Performance>) => scoreLineup(alone(id), new Map([[special.playerId, [perf(p)]]]), true);
      const normal = score(special.playerId, {});
      const boosted = score(special.id, {});
      expect(boosted.points).toBe(normal.points);
      expect(boosted.coins).toBe(normal.coins * special.multiplier);
      expect(boosted.bonusCoins).toBe(boosted.coins - normal.coins);
      // Each part has its own limit, so the bonus is felt even in a record week.
      expect(score(special.id, { goals: 90 }).coins).toBe(WEEKLY_COIN_CAP + SPECIAL_BONUS_CAP);
      expect(score(special.id, { minutes: 10, red: true }).coins).toBe(0);
    }
    expect(scoreLineup(lineup, all({ goals: 5 }), true).coins).toBe(WEEKLY_COIN_CAP);
    expect(scoreLineup(lineup, all({ minutes: 10, red: true }), true).coins).toBe(0);
    expect(scoreLineup(EMPTY_LINEUP, all({}), true).points).toBe(0);
  });
  it("lands in a sensible range over a season", () => {
    const totals = gameweeks().flatMap((g) => {
      const p = gameweekPerformances(g, g.deadline + 7 * 86_400_000);
      return Array.from({ length: 20 }, (_, i) => scoreLineup(quickPick(`range-${i}`).lineup, p, true));
    });
    const mean = totals.reduce((s, t) => s + t.points, 0) / totals.length;
    expect(mean).toBeGreaterThan(20);
    expect(mean).toBeLessThan(60);
  });
});

describe("promos", () => {
  it("run for two gameweeks with three earned cards and three gem editions", () => {
    for (let n = 1; n <= 10; n++) {
      const p = promo(n)!;
      expect(new Set([...p.cards, ...p.editions].map((c) => c.playerId)).size).toBe(6);
      expect(new Set(p.cards.map((c) => c.challenge.title)).size).toBe(3);
      // An edition is only a look: it can never be fielded or bought as a card.
      for (const e of p.editions) expect(cardById(e.id)).toBeUndefined();
      expect(p.until).toBe(gameweek(n * 2)!.deadline);
      expect(cardById(p.cards[0].id)?.special).toBe(p.name);
    }
    expect(promo(11)).toBeUndefined();
    expect(currentPromo(0)?.number).toBe(1);
    expect(currentPromo(gameweek(2)!.deadline)?.number).toBe(2);
  });
  it("asks for the full targets over two gameweeks and half in the short first promo", () => {
    expect(promo(2)!.cards.map((c) => [c.challenge.target, c.challenge.minOdds, c.challenge.level])).toEqual([[35, 2, 8], [10, 6, 5], [120, 0, 5]]);
    expect(promo(1)!.cards.map((c) => c.challenge.target)).toEqual([18, 10, 60]);
  });
  it("counts only won bets at the right odds, among the first five of a day", () => {
    const day = Date.UTC(2027, 0, 12, 10);
    const p = { from: day - 86_400_000, until: day + 5 * 86_400_000 };
    const bet = (minute: number, o: Partial<PlacedBet> = {}): PlacedBet => ({ odds: 2, won: true, placedAt: day + minute * 60_000, settledAt: day + 7_200_000, ...o });
    // The sixth and seventh win of a day don't count, whatever order they arrive in.
    expect(promoWins([6, 5, 4, 3, 2, 1, 0].map((m) => bet(m)), p, 2)).toBe(5);
    // Lost, open and low-odds bets use up a place.
    expect(promoWins([bet(0, { won: false }), bet(1, { won: false, settledAt: null }), bet(2, { odds: 1.99 }), bet(3), bet(4), bet(5)], p, 2)).toBe(2);
    // A new day in Madrid starts at 23:00 UTC in winter.
    expect(promoWins([0, 1, 2, 3, 4, 5].map((m) => bet(12 * 60 + 58 + m)), p, 2)).toBe(6);
    // Placed before the promo, or settled after it.
    expect(promoWins([bet(0, { placedAt: p.from - 1 }), bet(1, { settledAt: p.until }), bet(2)], p, 2)).toBe(1);
  });
  it("rejects special cards that were never released", () => {
    const outsider = allFootballers().find((p) => promo(1)!.cards.every((c) => c.playerId !== p.id))!;
    expect(cardById(`p1~${outsider.id}`)).toBeUndefined();
    expect(cardById("px~nobody")).toBeUndefined();
  });
  it("returns 70% of what was paid, falling to 50%", () => {
    expect([0, 1, 2, 3, 4, 20].map((n) => releaseValue(50_000, n))).toEqual([35_000, 32_500, 30_000, 27_500, 25_000, 25_000]);
  });
});
