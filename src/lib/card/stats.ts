import { DAILY_BETS_FREE } from "../limits";
/**
 * Card stats, worked out from a player's settled bets. The whole history is
 * replayed every time, so the same bets always give the same card and nothing
 * the browser sends can change it.
 *
 * Every stat has a bar. Good results fill it and a full bar adds one point; a
 * loss empties part of it but never takes a point away. Stake size is ignored.
 */
export const STAT_NAMES = ["Pace", "Dribbling", "Passing", "Shooting", "Defending", "Physical"] as const;
export const STAT_HOW = [
  "Win several bets in a row",
  "Win combos",
  "Beat your friends",
  "Win at odds of 2.00 or more",
  "Win at odds under 2.00",
  "Finish the week in profit",
] as const;
const PACE = 0, DRIBBLING = 1, PASSING = 2, SHOOTING = 3, DEFENDING = 4, PHYSICAL = 5;

export const STYLES = [
  { id: "winger", name: "Winger", boost: "Pace and dribbling", stats: [PACE, DRIBBLING] },
  { id: "playmaker", name: "Playmaker", boost: "Passing and shooting", stats: [PASSING, SHOOTING] },
  { id: "defender", name: "Defender", boost: "Defending and physical", stats: [DEFENDING, PHYSICAL] },
] as const;
export type StyleId = (typeof STYLES)[number]["id"];

const START = 50;
const START_BOOST = 12;
const MAX = 99;
/**
 * Only the first bets of a day count. This is the free daily bet limit, so the extra
 * bets of a Futero Club member can never lift their card. Friend bets don't use up
 * the daily limit, so they get the same allowance of their own.
 */
export const COUNTED_PER_DAY = DAILY_BETS_FREE;
/** Shorter odds than this are close to certain and don't build a winning streak. */
const STREAK_MIN_ODDS = 1.3;
const LOSS = 15;
const WEEK_MIN_BETS = 3;

const DAY = 86_400_000;
/** The daily bet limit resets at midnight in Madrid, so the card has to as well. */
const madridDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });
/** 5 January 1970 was a Monday, so weeks run Monday to Sunday (UTC). */
const WEEK_OFFSET = 4 * DAY;

export interface CardEvent {
  kind: "bet" | "friend";
  /** "none" covers void, cashed out and drawn: they use up a counted bet but change nothing. */
  result: "won" | "lost" | "none";
  placedAt: number;
  /** When the result was known: the last match's kick-off, not when the player looked. */
  at: number;
  odds: number;
  legs: number;
  opponent?: string;
}

export interface CardStats {
  stats: number[];
  /** Bar towards the next point of each stat, 0 to 99. */
  bars: number[];
  /** Orders the world ranking. */
  score: number;
}

export function startStats(style: StyleId): number[] {
  const boosted: readonly number[] = STYLES.find((s) => s.id === style)!.stats;
  return STAT_NAMES.map((_, i) => START + (boosted.includes(i) ? START_BOOST : 0));
}

export const START_SCORE = START * 6 + START_BOOST * 2;

/** Points get harder to earn as a stat grows. */
function effort(value: number): number {
  return value < 70 ? 1 : value < 80 ? 2 : value < 90 ? 3 : 4;
}

function counted(events: CardEvent[]): CardEvent[] {
  const perDay = new Map<string, number>();
  const friendWins = new Set<string>();
  return [...events]
    .sort((a, b) => a.placedAt - b.placedAt)
    .filter((e) => {
      const day = madridDay.format(e.placedAt);
      const slot = `${day}:${e.kind}`;
      const n = (perDay.get(slot) ?? 0) + 1;
      perDay.set(slot, n);
      if (n > COUNTED_PER_DAY || e.result === "none") return false;
      if (e.kind === "friend" && e.result === "won") {
        // One win per friend per day, so two friends can't trade wins all day.
        const key = `${day}:${e.opponent}`;
        if (friendWins.has(key)) return false;
        friendWins.add(key);
      }
      return true;
    })
    .sort((a, b) => a.at - b.at || a.placedAt - b.placedAt);
}

export function cardStats(style: StyleId, events: CardEvent[], now: number): CardStats {
  const stats = startStats(style);
  const bars = stats.map(() => 0);
  let streak = 0;

  const fill = (i: number, amount: number) => {
    if (stats[i] >= MAX) return;
    bars[i] += amount / effort(stats[i]);
    while (bars[i] >= 100 && stats[i] < MAX) {
      // What spills over the full bar is worth less when the next point is harder.
      const spill = (bars[i] - 100) * effort(stats[i]);
      stats[i]++;
      bars[i] = spill / effort(stats[i]);
    }
    if (stats[i] >= MAX) bars[i] = 0;
  };
  const drain = (i: number) => {
    bars[i] = Math.max(0, bars[i] - LOSS);
  };

  let week = { index: -1, bets: 0, profit: 0 };
  const closeWeek = () => {
    const ended = (week.index + 1) * 7 * DAY + WEEK_OFFSET <= now;
    if (ended && week.bets >= WEEK_MIN_BETS && week.profit > 0) fill(PHYSICAL, 100);
  };

  for (const e of counted(events)) {
    const index = Math.floor((e.at - WEEK_OFFSET) / (7 * DAY));
    if (index !== week.index) {
      closeWeek();
      week = { index, bets: 0, profit: 0 };
    }
    const target = e.kind === "friend" ? PASSING : e.legs > 1 ? DRIBBLING : e.odds >= 2 ? SHOOTING : DEFENDING;
    week.bets++;
    if (e.result === "lost") {
      week.profit -= 1;
      streak = 0;
      drain(PACE);
      drain(target);
      continue;
    }
    week.profit += e.kind === "friend" ? 1 : e.odds - 1;
    // Longer odds are harder to land, so they fill more of the bar.
    if (e.kind === "friend") fill(PASSING, 80);
    else if (e.legs > 1) fill(DRIBBLING, Math.min(250, 40 * (e.odds - 1)));
    else if (e.odds >= 2) fill(SHOOTING, Math.min(200, 40 * (e.odds - 1)));
    else fill(DEFENDING, 60 * (e.odds - 1));
    if (e.kind === "friend" || e.odds >= STREAK_MIN_ODDS) {
      streak++;
      fill(PACE, 25 * Math.min(streak, 4));
    }
  }
  closeWeek();

  const score = stats.reduce((a, b) => a + b, 0) + bars.reduce((a, b) => a + b, 0) / 100;
  return { stats, bars: bars.map((b) => Math.floor(b)), score: Math.round(score * 100) / 100 };
}
