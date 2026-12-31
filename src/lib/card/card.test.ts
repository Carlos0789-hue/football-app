import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkDetails } from "./details";
import { lastPlace, RANKS, standing } from "./ranks";
import { BUNDLES, CLAN_JERSEYS } from "../clans/ground";
import { CLAN_COLOURS, clanJerseyId, jerseyOf, lockHint, lockText, offerFor, SHOP, type Locked } from "./shop";
import { cardStats, COUNTED_PER_DAY, START_SCORE, startStats, type CardEvent } from "./stats";

const N = COUNTED_PER_DAY;
const first = Array.from({ length: N }, (_, i) => i);

const DAY = 86_400_000;
/** Monday 4 January 2027, 12:00 UTC. */
const MONDAY = Date.UTC(2027, 0, 4, 12);
const [PACE, DRIBBLING, PASSING, SHOOTING, DEFENDING, PHYSICAL] = [0, 1, 2, 3, 4, 5];

const bet = (day: number, result: CardEvent["result"], odds: number, more: Partial<CardEvent> = {}): CardEvent => ({
  kind: "bet",
  result,
  placedAt: MONDAY + day * DAY,
  at: MONDAY + day * DAY + 3_600_000,
  odds,
  legs: 1,
  ...more,
});
const during = MONDAY + 2 * DAY;

describe("starting style", () => {
  it("lifts the two chosen stats and gives everyone the same total", () => {
    expect(startStats("winger")).toEqual([62, 62, 50, 50, 50, 50]);
    expect(startStats("playmaker")).toEqual([50, 50, 62, 62, 50, 50]);
    expect(startStats("defender")).toEqual([50, 50, 50, 50, 62, 62]);
    for (const s of ["winger", "playmaker", "defender"] as const) expect(cardStats(s, [], during).score).toBe(START_SCORE);
  });
});

describe("results raise the matching stat", () => {
  it("long odds raise shooting", () => {
    const r = cardStats("winger", [bet(0, "won", 4.5)], during);
    expect(r.stats[SHOOTING]).toBe(51);
    expect(r.bars[SHOOTING]).toBe(40);
    expect(r.bars[PACE]).toBe(25);
    expect(r.stats[DEFENDING]).toBe(50);
  });
  it("short odds raise defending, combos dribbling, friends passing", () => {
    expect(cardStats("winger", [bet(0, "won", 1.6)], during).bars[DEFENDING]).toBe(36);
    expect(cardStats("winger", [bet(0, "won", 6, { legs: 3 })], during).stats[DRIBBLING]).toBe(64);
    expect(cardStats("winger", [bet(0, "won", 2, { kind: "friend", opponent: "a" })], during).bars[PASSING]).toBe(80);
  });
  it("a profitable week raises physical once it has ended", () => {
    const week = [bet(0, "won", 2.5), bet(1, "lost", 2), bet(2, "won", 2)];
    expect(cardStats("winger", week, MONDAY + 3 * DAY).stats[PHYSICAL]).toBe(50);
    expect(cardStats("winger", week, MONDAY + 7 * DAY).stats[PHYSICAL]).toBe(51);
    expect(cardStats("winger", [bet(0, "lost", 2.5), bet(1, "lost", 2), bet(2, "won", 2)], MONDAY + 7 * DAY).stats[PHYSICAL]).toBe(50);
  });
});

describe("fair play", () => {
  it("a loss empties part of a bar but never takes a point", () => {
    const up = [bet(0, "won", 3.5)];
    const before = cardStats("winger", up, during);
    expect(before.stats[SHOOTING]).toBe(51);
    const after = cardStats("winger", [...up, ...Array.from({ length: 4 }, () => bet(1, "lost", 3))], during);
    expect(after.stats).toEqual(before.stats);
    expect(after.bars[SHOOTING]).toBe(0);
  });
  it("only the first bets of a day (the free limit) count, including void and cashed out ones", () => {
    const three = first.map((i) => bet(0, "lost", 2, { placedAt: MONDAY + i }));
    const late = bet(0, "won", 9, { placedAt: MONDAY + 100 });
    expect(cardStats("winger", [...three, late], during).score).toBe(START_SCORE);
    const voids = three.map((e) => ({ ...e, result: "none" as const }));
    expect(cardStats("winger", [...voids, late], during).score).toBe(START_SCORE);
  });
  it("gives a member who bets more than the free limit the same card", () => {
    const free = Array.from({ length: 30 * N }, (_, i) => bet(Math.floor(i / N), i % 4 ? "won" : "lost", 2.5, { placedAt: MONDAY + Math.floor(i / N) * DAY + i }));
    const extra = Array.from({ length: 60 }, (_, i) => bet(i % 30, "won", 5, { placedAt: MONDAY + (i % 30) * DAY + 1_000 + i }));
    const now = MONDAY + 40 * DAY;
    expect(cardStats("winger", [...free, ...extra], now)).toEqual(cardStats("winger", free, now));
  });
  it("counts friend bets separately, the same number a day", () => {
    const bets = first.map((i) => bet(0, "won", 2.5, { placedAt: MONDAY + i }));
    const friend = (i: number) => bet(0, "won", 2, { kind: "friend", opponent: `f${i}`, placedAt: MONDAY + 100 + i });
    const friends = first.map(friend);
    const full = cardStats("winger", [...bets, ...friends], during);
    expect(full.score).toBeGreaterThan(cardStats("winger", [...bets, ...friends.slice(1)], during).score);
    expect(cardStats("winger", [...bets, ...friends, friend(N)], during)).toEqual(full);
  });
  it("starts a new day at midnight in Madrid", () => {
    const at = (h: number, m: number) => bet(0, "won", 2.5, { placedAt: Date.UTC(2027, 0, 4, h, m) });
    const before = first.map((i) => at(22, i * 5));
    expect(cardStats("winger", [...before, at(22, 55)], during)).toEqual(cardStats("winger", before, during));
    expect(cardStats("winger", [...before, at(23, 10)], during).score).toBeGreaterThan(cardStats("winger", before, during).score);
  });
  it("counts one win per friend per day", () => {
    const win = (i: number, opponent: string) => bet(0, "won", 2, { kind: "friend", opponent, placedAt: MONDAY + i });
    const one = cardStats("winger", [win(0, "a")], during);
    expect(cardStats("winger", [win(0, "a"), win(1, "a")], during)).toEqual(one);
    expect(cardStats("winger", [win(0, "a"), win(1, "b")], during).score).toBeGreaterThan(one.score);
  });
  it("near-certain odds barely help and build no streak", () => {
    const r = cardStats("winger", [bet(0, "won", 1.05)], during);
    expect(r.bars[PACE]).toBe(0);
    expect(r.bars[DEFENDING]).toBeLessThanOrEqual(3);
  });
  it("gives the same card whatever order the bets arrive in, and never passes 99", () => {
    const many = Array.from({ length: 4_000 }, (_, i) => bet(Math.floor(i / 5), i % 4 ? "won" : "lost", 1.4 + (i % 7), { placedAt: MONDAY + Math.floor(i / 5) * DAY + i, legs: 1 + (i % 3) }));
    const r = cardStats("defender", many, MONDAY + 900 * DAY);
    expect(cardStats("defender", [...many].reverse(), MONDAY + 900 * DAY)).toEqual(r);
    expect(Math.max(...r.stats)).toBeLessThanOrEqual(99);
  });
});

describe("ranks", () => {
  it("shares the ladder out by place, at any size", () => {
    const names = (total: number, places: number[]) => places.map((p) => RANKS[standing(p, total, true).rank].name);
    expect(names(100_000, [1, 1_000, 1_001, 4_000, 8_000, 45_000, 80_000, 80_001])).toEqual(["Global Elite", "Global Elite", "Champion", "Champion", "Master", "Skilled", "Amateur", "Starter"]);
    expect(names(50, [1, 2, 3, 4, 50])).toEqual(["Global Elite", "Champion", "Master", "Master", "Starter"]);
  });
  it("keeps a player who hasn't earned anything at Starter", () => {
    expect(standing(1, 1, false)).toMatchObject({ rank: 0, number: 54 });
  });
  it("shows a number inside the rank's own range that rises with the place", () => {
    for (const total of [1, 7, 50, 1_234]) {
      let last = 100;
      for (let p = 1; p <= total; p++) {
        const s = standing(p, total, true);
        expect(s.number).toBeGreaterThanOrEqual(RANKS[s.rank].number);
        expect(s.number).toBeLessThan(RANKS[s.rank + 1]?.number ?? 100);
        expect(s.number).toBeLessThanOrEqual(last);
        last = s.number;
      }
    }
  });
  it("has no rounding slips at the edges", () => {
    expect(lastPlace(7, 50)).toBe(4);
    expect(lastPlace(6, 50)).toBe(7);
  });
});

const NEW = { rank: 0, level: 1, tasks: 0 };

describe("setup and shop", () => {
  it("tidies names and rejects bad ones", () => {
    expect(checkDetails({ shirtName: "  Müller ", shirtNumber: 7, teamName: "Los  Reyes 7" })).toEqual({ ok: true, details: { shirtName: "Müller", shirtNumber: 7, teamName: "Los Reyes 7" } });
    for (const bad of [
      { shirtName: "", shirtNumber: 7, teamName: "Reyes" },
      { shirtName: "<b>x</b>", shirtNumber: 7, teamName: "Reyes" },
      { shirtName: "Carl", shirtNumber: 0, teamName: "Reyes" },
      { shirtName: "Carl", shirtNumber: NaN, teamName: "Reyes" },
      { shirtName: "Carl", shirtNumber: 7, teamName: "ab" },
    ])
      expect(checkDetails(bad).ok).toBe(false);
  });
  it("sells, gives and locks items by the rules", () => {
    const item = (id: string) => [...SHOP.jersey, ...SHOP.logo].find((i) => i.id === id)!;
    expect(offerFor("logo", item("star"), [], NEW)).toEqual({ kind: "buy", price: 200 });
    expect(offerFor("logo", item("star"), ["logo:star"], NEW)).toEqual({ kind: "wear" });
    expect(offerFor("logo", item("wing"), [], { ...NEW, rank: 6 })).toEqual({ kind: "locked", by: "rank", need: 7, have: 6 });
    expect(offerFor("logo", item("wing"), [], { ...NEW, rank: 7 })).toEqual({ kind: "wear" });
    expect(offerFor("logo", item("wing"), ["logo:wing"], NEW)).toEqual({ kind: "wear" });
    expect(offerFor("logo", item("hex"), [], { rank: 9, level: 100, tasks: 999 })).toEqual({ kind: "gems" });
    expect(offerFor("logo", item("hex"), ["logo:hex"], NEW)).toEqual({ kind: "wear" });
  });
  it("starts everyone in black and unlocks the other jerseys by level and tasks", () => {
    const wearable = (reached: typeof NEW, owned: string[] = []) => SHOP.jersey.filter((j) => offerFor("jersey", j, owned, reached).kind === "wear").map((j) => j.id);
    expect(wearable(NEW)).toEqual(["black"]);
    expect(wearable({ ...NEW, level: 2, tasks: 14 })).toEqual(["black"]);
    expect(wearable({ ...NEW, level: 5 })).toEqual(["black", "white", "navy"]);
    expect(wearable({ ...NEW, tasks: 15 })).toEqual(["black", "green"]);
    expect(wearable({ ...NEW, level: 12, tasks: 15 })).toHaveLength(6);
    // Bought with gems, or worn before jerseys had to be earned.
    expect(wearable(NEW, ["jersey:purple"])).toEqual(["black", "purple"]);
  });
  it("says what unlocks a jersey", () => {
    const lock = (id: string, tasks = 0) => offerFor("jersey", jerseyOf(id), [], { ...NEW, tasks }) as Locked;
    expect(lockText(lock("navy"))).toBe("Level 5");
    expect(lockText(lock("green", 4))).toBe("4 of 15 tasks");
    expect(lockHint(lock("navy"))).toBe("Reach level 5 (you're level 1)");
    expect(lockHint(lock("green", 14))).toBe("Finish 1 more daily task");
  });
  it("sells the special jerseys for gems only", () => {
    const special = SHOP.jersey.filter((j) => j.gems);
    expect(special).toHaveLength(8);
    for (const j of special) {
      expect(offerFor("jersey", j, [], { rank: 9, level: 100, tasks: 999 })).toEqual({ kind: "gems" });
      expect(offerFor("jersey", j, [`jersey:${j.id}`], NEW)).toEqual({ kind: "wear" });
    }
  });
  it("falls back to black for jerseys we don't know", () => {
    expect(jerseyOf("navy").id).toBe("navy");
    expect(jerseyOf("plain").id).toBe("black");
    expect(jerseyOf(clanJerseyId("hoops", "plum")).id).toBe("clan-hoops-plum");
  });
  it("has a large and a small picture of every jersey", () => {
    const ids = [...SHOP.jersey.map((j) => j.id), ...CLAN_JERSEYS.flatMap((j) => CLAN_COLOURS.map((c) => clanJerseyId(j.key.split(":")[1], c.id))), ...BUNDLES.map((b) => clanJerseyId(b.id, "black"))];
    for (const id of ids) {
      expect(jerseyOf(id).id).toBe(id);
      expect(existsSync(`public/jerseys/${id}.webp`) && existsSync(`public/jerseys/${id}-small.webp`)).toBe(true);
    }
    for (const b of BUNDLES) expect(existsSync(`public/banners/${b.id}.webp`)).toBe(true);
  });
});
