import type { Fixture } from "../data/fixtures";
import { isFinished, rng, simulateResult } from "../data/simulate";
import type { Gameweek } from "./gameweeks";
import { clubFootballers, type Footballer, type Position } from "./players";

/** What one footballer did in one match. The data feed will supply the same fields. */
export interface Performance {
  playerId: string;
  fixtureId: string;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  yellow: number;
  red: boolean;
  /** Player of the match. */
  best: boolean;
}

const GOAL: Record<Position, number> = { FWD: 4, MID: 5, DEF: 6, GK: 6 };

/** Team points, in the style of Champions League fantasy games. */
export function matchPoints(p: Performance, position: Position): number {
  if (p.minutes === 0) return 0;
  const back = position === "GK" || position === "DEF";
  return (
    (p.minutes >= 60 ? 2 : 0) +
    p.goals * GOAL[position] +
    p.assists * 3 +
    (back && p.cleanSheet ? 4 : 0) +
    (p.best ? 3 : 0) -
    p.yellow -
    (p.red ? 3 : 0)
  );
}

const SCORES: Record<Position, number> = { GK: 0, DEF: 0.6, MID: 2.2, FWD: 5 };
const CREATES: Record<Position, number> = { GK: 0.05, DEF: 1, MID: 3, FWD: 2.5 };
const SHAPE: [Position, number][] = [
  ["GK", 1],
  ["DEF", 4],
  ["MID", 3],
  ["FWD", 3],
];

interface OnPitch {
  p: Footballer;
  from: number;
  to: number;
  perf: Performance;
}

/** Practice performances that add up to the match's practice result. */
function simulate(f: Fixture): Performance[] {
  const result = simulateResult(f);
  const r = rng(`performance:${f.id}`);
  const sides = (["home", "away"] as const).map((side) => {
    const conceded = side === "home" ? result.ft.away : result.ft.home;
    const squad = clubFootballers(side === "home" ? f.homeId : f.awayId);
    const players: OnPitch[] = [];
    const add = (p: Footballer, from: number) => {
      const perf: Performance = { playerId: p.id, fixtureId: f.id, minutes: 0, goals: 0, assists: 0, cleanSheet: false, yellow: 0, red: false, best: false };
      players.push({ p, from, to: 90, perf });
    };
    const reserves: Footballer[] = [];
    for (const [position, count] of SHAPE) {
      // Mostly the best available, with some rotation and the odd injury.
      const order = squad
        .filter((p) => p.position === position)
        .map((p) => ({ p, k: p.rating + r() * 7 - (r() < 0.07 ? 100 : 0) }))
        .sort((x, y) => y.k - x.k);
      order.forEach((o, i) => {
        if (i < count) add(o.p, 0);
        else if (position !== "GK") reserves.push(o.p);
      });
    }
    const changes = 3 + Math.floor(r() * 3);
    for (let i = 0; i < changes && reserves.length; i++) {
      const on = reserves.splice(Math.floor(r() * reserves.length), 1)[0];
      const off = players.filter((x) => x.from === 0 && x.to === 90 && x.p.position === on.position);
      if (!off.length) continue;
      const minute = 50 + Math.floor(r() * 38);
      off[Math.floor(r() * off.length)].to = minute;
      add(on, minute);
    }
    for (const x of players) {
      x.perf.minutes = x.to - x.from;
      x.perf.cleanSheet = conceded === 0 && x.perf.minutes >= 60;
    }
    return players;
  });

  const choose = (list: OnPitch[], weight: Record<Position, number>) => {
    const ws = list.map((x) => weight[x.p.position] * Math.exp((x.p.rating - 75) / 8));
    let t = r() * ws.reduce((a, b) => a + b, 0);
    return list.find((_, i) => (t -= ws[i]) <= 0) ?? list[list.length - 1];
  };
  for (const g of result.goals) {
    const on = sides[g.side === "home" ? 0 : 1].filter((x) => x.from <= g.minute && x.to >= g.minute);
    const scorer = choose(on, SCORES);
    scorer.perf.goals++;
    if (r() < 0.75) choose(on.filter((x) => x !== scorer), CREATES).perf.assists++;
  }
  const everyone = sides.flat();
  for (let i = 0; i < (result.cards ?? 0); i++) {
    const x = everyone[Math.floor(r() * everyone.length)];
    if (x.perf.yellow === 0) x.perf.yellow = 1;
    else x.perf.red = true;
  }
  const best = everyone.map((x) => ({ x, k: matchPoints(x.perf, x.p.position) + r() })).sort((a, b) => b.k - a.k)[0];
  best.x.perf.best = true;
  return everyone.map((x) => x.perf);
}

const cache = new Map<string, Performance[]>();

/** Everyone who played in a finished match. This is where the data feed plugs in. */
export function matchPerformances(f: Fixture): Performance[] {
  let list = cache.get(f.id);
  if (!list) cache.set(f.id, (list = simulate(f)));
  return list;
}

/** Performances in a gameweek so far, by footballer. Someone can play twice in one gameweek. */
export function gameweekPerformances(g: Gameweek, now: number): Map<string, Performance[]> {
  const out = new Map<string, Performance[]>();
  for (const f of g.fixtures) {
    if (!isFinished(f, now)) continue;
    for (const p of matchPerformances(f)) {
      const list = out.get(p.playerId);
      if (list) list.push(p);
      else out.set(p.playerId, [p]);
    }
  }
  return out;
}
