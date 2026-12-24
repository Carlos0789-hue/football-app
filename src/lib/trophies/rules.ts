import { COMPETITIONS } from "../data/competitions";
import { CAREER_TROPHIES, TASK_TROPHIES, type CareerId, type TaskTrophyId } from "./catalog";

/**
 * Works out career trophies from a player's settled bets. The whole history is
 * replayed, so nothing the browser sends can win a trophy. No trophy asks
 * for a bigger stake or for more bets in a day.
 */
export interface BetResult {
  /** Cancelled bets are "void"; a cash out is neither a win nor a loss. */
  status: "won" | "lost" | "void" | "cashed_out";
  stake: number;
  payout: number;
  placedAt: number;
  /** Kick-off of the last match, when the result was decided. */
  at: number;
  /** Picks that counted, without cancelled matches. */
  legs: { matchId: string; marketId: string; competition: string; tier: string; odds: number }[];
}

export interface FriendWin {
  opponent: string;
  at: number;
}

export interface Progress {
  /** How far along, up to the trophy's goal. */
  value: number;
  wonAt: number | null;
}

/** Shorter odds than this are close to certain, so they don't build a run. */
const RUN_MIN_ODDS = 1.3;
const GIANT_ODDS = 5;
const COMBO_PICKS = 4;
const PROFIT_WEEK_BETS = 3;
/** No more than a free account can bet in a day, so a membership never gets there faster. */
const CENTURY_PER_DAY = 3;

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** 5 January 1970 was a Monday, so weeks run Monday to Sunday (UTC). */
const WEEK_OFFSET = 4 * DAY;
const weekOf = (t: number) => Math.floor((t - WEEK_OFFSET) / WEEK);
const weekEnd = (week: number) => (week + 1) * WEEK + WEEK_OFFSET;

const betOdds = (b: BetResult) => b.legs.reduce((p, l) => p * l.odds, 1);

export function careerProgress(bets: BetResult[], friendWins: FriendWin[], now: number): Record<CareerId, Progress> {
  const goals = Object.fromEntries(CAREER_TROPHIES.map((t) => [t.id, t.goal])) as Record<CareerId, number>;
  const out = Object.fromEntries(CAREER_TROPHIES.map((t) => [t.id, { value: 0, wonAt: null }])) as unknown as Record<CareerId, Progress>;
  /** Records the best value so far and the moment the goal was first reached. */
  const reach = (id: CareerId, value: number, at: number) => {
    const p = out[id];
    p.value = Math.min(goals[id], Math.max(p.value, value));
    if (p.wonAt === null && value >= goals[id]) p.wonAt = at;
  };

  const ordered = [...bets].sort((a, b) => a.at - b.at || a.placedAt - b.placedAt);
  const bigMatches = new Set<string>();
  const competitions = new Set<string>();
  const winsPerDay = new Map<number, number>();
  let run = 0;
  let wins = 0;

  for (const b of ordered) {
    if (b.status === "lost") run = 0;
    if (b.status !== "won") continue;
    const price = betOdds(b);
    reach("opening-goal", 1, b.at);
    if (price >= RUN_MIN_ODDS) reach("on-fire", ++run, b.at);
    if (b.legs.length >= COMBO_PICKS) reach("perfect-combo", 1, b.at);
    if (b.legs.length === 1 && price >= GIANT_ODDS) reach("giant-killer", 1, b.at);
    if (b.legs.some((l) => l.marketId === "correct-score")) reach("crystal-ball", 1, b.at);
    for (const l of b.legs) {
      if (l.tier === "big") bigMatches.add(l.matchId);
      if (COMPETITIONS.some((c) => c.id === l.competition)) competitions.add(l.competition);
    }
    reach("big-stage", bigMatches.size, b.at);
    reach("grand-tour", competitions.size, b.at);
    const day = Math.floor(b.at / DAY);
    const today = (winsPerDay.get(day) ?? 0) + 1;
    winsPerDay.set(day, today);
    if (today <= CENTURY_PER_DAY) reach("century", ++wins, b.at);
  }
  // A run only shows as progress while it is still alive.
  if (out["on-fire"].wonAt === null) out["on-fire"].value = run;

  const weeks = new Map<number, BetResult[]>();
  for (const b of ordered) {
    if (b.status === "void") continue;
    const w = weekOf(b.at);
    weeks.set(w, [...(weeks.get(w) ?? []), b]);
  }
  let profitRun = 0;
  let last = -Infinity;
  for (const [week, list] of weeks) {
    // A week only counts once it is over: a late loss can still spoil it.
    const over = weekEnd(week) <= now;
    const unbeaten = list.every((b) => b.status !== "lost");
    const good = list.filter((b) => b.status === "won" && betOdds(b) >= RUN_MIN_ODDS).length;
    if (over && unbeaten) {
      if (good >= goals["clean-sheet"]) reach("clean-sheet", good, weekEnd(week));
    }
    if (!over) {
      if (out["clean-sheet"].wonAt === null) out["clean-sheet"].value = unbeaten ? Math.min(good, goals["clean-sheet"]) : 0;
      continue;
    }
    const profit = list.reduce((sum, b) => sum + b.payout - b.stake, 0);
    const inProfit = list.length >= PROFIT_WEEK_BETS && profit > 0;
    profitRun = inProfit ? (week === last + 1 ? profitRun + 1 : 1) : 0;
    last = week;
    if (profitRun) reach("in-form", profitRun, weekEnd(week));
  }
  // Missing last week ends the run.
  if (out["in-form"].wonAt === null) out["in-form"].value = last >= weekOf(now) - 1 ? profitRun : 0;

  const beaten = new Set<string>();
  for (const w of [...friendWins].sort((a, b) => a.at - b.at)) {
    beaten.add(w.opponent);
    reach("bragging-rights", 1, w.at);
    reach("derby-boss", beaten.size, w.at);
  }
  return out;
}

export interface TaskDone {
  /** The task's day, YYYY-MM-DD. */
  day: string;
  at: number;
}

export function taskProgress(done: TaskDone[]): Record<TaskTrophyId, Progress> {
  const out: Record<TaskTrophyId, Progress> = {
    "hat-trick": { value: 0, wonAt: null },
    "ever-present": { value: 0, wonAt: null },
    taskmaster: { value: 0, wonAt: null },
  };
  const perDay = new Map<string, number>();
  let total = 0;
  for (const t of [...done].sort((a, b) => a.at - b.at)) {
    const today = (perDay.get(t.day) ?? 0) + 1;
    perDay.set(t.day, today);
    const values = { "hat-trick": today, "ever-present": perDay.size, taskmaster: ++total };
    for (const { id, goal } of TASK_TROPHIES) {
      const p = out[id];
      p.value = Math.min(goal, Math.max(p.value, values[id]));
      if (p.wonAt === null && values[id] >= goal) p.wonAt = t.at;
    }
  }
  return out;
}
