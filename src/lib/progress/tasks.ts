/** Daily tasks: three a day, the same for everyone, picked from the pool by date. */

export interface TaskBet {
  stake: number;
  odds: number;
  legs: { tier: string }[];
  placedDay: string;
  settledDay: string | null;
  won: boolean;
}

export interface TaskContext {
  day: string; // YYYY-MM-DD, Europe/Madrid
  bets: TaskBet[];
  challengesToday: number;
}

export interface TaskDef {
  id: string;
  title: string;
  coins: number;
  xp: number;
  target: number;
  progress: (c: TaskContext) => number;
}

const today = (c: TaskContext) => c.bets.filter((b) => b.placedDay === c.day);

export const TASKS: TaskDef[] = [
  { id: "place_two", title: "Place 2 bets", coins: 30, xp: 20, target: 2, progress: (c) => today(c).length },
  { id: "combo_three", title: "Build a combo with 3 or more matches", coins: 50, xp: 30, target: 1, progress: (c) => today(c).filter((b) => b.legs.length >= 3).length },
  { id: "long_shot", title: "Back a single at odds of 2.50 or more", coins: 40, xp: 25, target: 1, progress: (c) => today(c).filter((b) => b.legs.length === 1 && b.odds >= 2.5).length },
  { id: "big_match", title: "Bet on a Big Match", coins: 40, xp: 25, target: 1, progress: (c) => today(c).filter((b) => b.legs.some((l) => l.tier === "big")).length },
  { id: "challenge", title: "Challenge a friend", coins: 50, xp: 30, target: 1, progress: (c) => c.challengesToday },
  { id: "win_one", title: "Win a bet", coins: 40, xp: 30, target: 1, progress: (c) => c.bets.filter((b) => b.won && b.settledDay === c.day).length },
  { id: "stake_300", title: "Stake 300 coins in total", coins: 30, xp: 20, target: 300, progress: (c) => today(c).reduce((s, b) => s + b.stake, 0) },
  { id: "three_matches", title: "Bet on 3 different matches", coins: 30, xp: 20, target: 3, progress: (c) => today(c).reduce((s, b) => s + b.legs.length, 0) },
];

const byId = new Map(TASKS.map((t) => [t.id, t]));
export const taskById = (id: string) => byId.get(id);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The three tasks for a day. "Place 2 bets" is always one of them so every day has an easy start. */
export function dailyTasks(day: string): TaskDef[] {
  const rest = TASKS.filter((t) => t.id !== "place_two")
    .map((t) => ({ t, k: hash(`${day}:${t.id}`) }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 2)
    .map((x) => x.t);
  return [byId.get("place_two")!, ...rest];
}
