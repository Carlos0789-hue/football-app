import {
  MARGIN,
  MAX_SHOWN_PROBABILITY,
  MAX_SINGLE_ODDS,
  MIN_ODDS,
  MIN_SHOWN_PROBABILITY,
  type CompetitionLevel,
  type MarketFamily,
} from "./config";
import { MAX_GOALS, poissonPmf, scoreMatrix } from "./poisson";
import { judgeByScore, rulePeriod, type Period, type Rule, type Score, type Side } from "./rules";

export interface PlayerModel {
  id: string;
  name: string;
  side: Side;
  /** Share of the team's goals this player is expected to score while on the pitch (0..1). */
  goalShare: number;
  /** False once the player has been substituted off or sent off. */
  onPitch?: boolean;
}

export interface MatchModel {
  /** Pre-match expected goals for the full 90 minutes. */
  lambdaHome: number;
  lambdaAway: number;
  level: CompetitionLevel;
  /** 0 before kick-off; 1..90 during the match. */
  minute: number;
  score: Score;
  /** Required once the first half is over. */
  htScore?: Score;
  /** Goals scored so far, by player id (live only). */
  scorers?: string[];
  corners: { expected: number; sofar: number };
  cards: { expected: number; sofar: number };
  players: PlayerModel[];
}

export interface Selection {
  id: string;
  label: string;
  rule: Rule;
  odds: number;
  /** Fair probability of winning, given it is not voided. Never shown to users. */
  prob: number;
}

export interface Market {
  id: string;
  name: string;
  group: MarketGroup;
  family: MarketFamily;
  selections: Selection[];
}

export type MarketGroup = "Popular" | "Goals" | "Handicap" | "Halves" | "Scorers" | "Corners & cards" | "Correct score";

/** Share of a match's goals expected in each half. */
const FIRST_HALF_SHARE = 0.45;

/** Expected goals still to come in a period, from minute `t`, for a full-match rate `lambda`. */
export function remainingLambda(lambda: number, t: number, period: Period): number {
  const first = lambda * FIRST_HALF_SHARE * (Math.max(0, 45 - t) / 45);
  const second = lambda * (1 - FIRST_HALF_SHARE) * (Math.max(0, 90 - Math.max(t, 45)) / 45);
  if (period === "1h") return first;
  if (period === "2h") return second;
  return first + second;
}

/** The score so far within a period. */
function baseScore(m: MatchModel, period: Period): Score {
  if (period === "ft") return m.score;
  if (period === "1h") return m.minute >= 45 && m.htScore ? m.htScore : m.score;
  if (m.minute < 45 || !m.htScore) return { home: 0, away: 0 };
  return { home: m.score.home - m.htScore.home, away: m.score.away - m.htScore.away };
}

/** A period is still open for betting. */
function periodOpen(m: MatchModel, period: Period): boolean {
  if (period === "1h") return m.minute < 44;
  return m.minute < 89;
}

/** Round odds down onto a bookmaker-style ladder. */
export function toLadder(odds: number): number {
  const step = odds < 3 ? 0.01 : odds < 6 ? 0.05 : odds < 10 ? 0.1 : odds < 20 ? 0.5 : odds < 50 ? 1 : 5;
  const v = Math.floor(odds / step + 1e-9) * step;
  return Math.min(MAX_SINGLE_ODDS, Math.max(MIN_ODDS, Number(v.toFixed(2))));
}

/** Decimal odds for a fair probability with the given overround. */
export function priceOf(prob: number, margin: number): number {
  return toLadder(1 / (prob * (1 + margin)));
}

/**
 * Whether a selection can be offered at all: its price after margin must sit
 * inside the odds range, otherwise clamping it would hand users free value.
 */
export function offerable(prob: number, margin: number): boolean {
  if (prob > MAX_SHOWN_PROBABILITY || prob < MIN_SHOWN_PROBABILITY) return false;
  const raw = 1 / (prob * (1 + margin));
  return raw >= MIN_ODDS && raw <= MAX_SINGLE_ODDS;
}

interface Probs {
  win: number;
  void: number;
}

/** Win/void probability of a score-based rule from a score matrix. */
function probsFromMatrix(rule: Rule, matrix: number[][], base: Score): Probs {
  let win = 0;
  let voided = 0;
  for (let h = 0; h <= MAX_GOALS; h++)
    for (let a = 0; a <= MAX_GOALS; a++) {
      const v = judgeByScore(rule, { home: base.home + h, away: base.away + a });
      if (v === "won") win += matrix[h][a];
      else if (v === "void") voided += matrix[h][a];
    }
  return { win, void: voided };
}

export function buildMarkets(m: MatchModel): Market[] {
  const margins = MARGIN[m.level];
  const matrices = new Map<Period, number[][]>();
  const matrixFor = (p: Period) => {
    let mx = matrices.get(p);
    if (!mx) {
      mx = scoreMatrix(remainingLambda(m.lambdaHome, m.minute, p), remainingLambda(m.lambdaAway, m.minute, p));
      matrices.set(p, mx);
    }
    return mx;
  };

  const markets: Market[] = [];

  /** Build a market of score-based rules, dropping selections nobody should be offered. */
  const scoreMarket = (
    id: string,
    name: string,
    group: MarketGroup,
    family: MarketFamily,
    picks: { key: string; label: string; rule: Rule }[],
    minSelections = 2,
  ) => {
    const period = rulePeriod(picks[0].rule);
    if (!periodOpen(m, period)) return;
    const mx = matrixFor(period);
    const base = baseScore(m, period);
    const selections: Selection[] = [];
    for (const p of picks) {
      const { win, void: v } = probsFromMatrix(p.rule, mx, base);
      if (v >= 1 - 1e-9) continue;
      const prob = win / (1 - v);
      if (!offerable(prob, margins[family])) continue;
      selections.push({ id: `${id}:${p.key}`, label: p.label, rule: p.rule, prob, odds: priceOf(prob, margins[family]) });
    }
    if (selections.length >= minSelections) markets.push({ id, name, group, family, selections });
  };

  // Popular
  scoreMarket("ft-result", "Match result", "Popular", "result", [
    { key: "1", label: "Home", rule: { kind: "result", period: "ft", pick: "1" } },
    { key: "X", label: "Draw", rule: { kind: "result", period: "ft", pick: "X" } },
    { key: "2", label: "Away", rule: { kind: "result", period: "ft", pick: "2" } },
  ]);
  scoreMarket("double-chance", "Double chance", "Popular", "result", [
    { key: "1X", label: "Home or draw", rule: { kind: "doubleChance", pick: "1X" } },
    { key: "12", label: "Home or away", rule: { kind: "doubleChance", pick: "12" } },
    { key: "X2", label: "Draw or away", rule: { kind: "doubleChance", pick: "X2" } },
  ]);
  scoreMarket("draw-no-bet", "Draw no bet", "Popular", "result", [
    { key: "1", label: "Home", rule: { kind: "drawNoBet", pick: "1" } },
    { key: "2", label: "Away", rule: { kind: "drawNoBet", pick: "2" } },
  ]);
  scoreMarket("btts", "Both teams to score", "Popular", "goals", [
    { key: "yes", label: "Yes", rule: { kind: "btts", period: "ft", pick: "yes" } },
    { key: "no", label: "No", rule: { kind: "btts", period: "ft", pick: "no" } },
  ]);

  // Goals
  for (const line of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5]) {
    scoreMarket(`total-ft-${line}`, `Total goals ${line}`, line === 2.5 ? "Popular" : "Goals", "goals", [
      { key: "over", label: `Over ${line}`, rule: { kind: "total", period: "ft", side: "over", line } },
      { key: "under", label: `Under ${line}`, rule: { kind: "total", period: "ft", side: "under", line } },
    ]);
  }
  for (const team of ["home", "away"] as const)
    for (const line of [0.5, 1.5, 2.5]) {
      scoreMarket(`team-total-${team}-${line}`, `${team === "home" ? "Home" : "Away"} goals ${line}`, "Goals", "goals", [
        { key: "over", label: `Over ${line}`, rule: { kind: "total", period: "ft", team, side: "over", line } },
        { key: "under", label: `Under ${line}`, rule: { kind: "total", period: "ft", team, side: "under", line } },
      ]);
    }

  // Handicap (home line; the away line mirrors it)
  for (const line of [-2.5, -2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 2.5]) {
    const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
    scoreMarket(`handicap-${line}`, `Handicap ${fmt(line)} / ${fmt(-line)}`, "Handicap", "handicap", [
      { key: "home", label: `Home ${fmt(line)}`, rule: { kind: "handicap", team: "home", line } },
      { key: "away", label: `Away ${fmt(-line)}`, rule: { kind: "handicap", team: "away", line: -line } },
    ]);
  }

  // Halves
  for (const period of ["1h", "2h"] as const) {
    const n = period === "1h" ? "1st half" : "2nd half";
    scoreMarket(`${period}-result`, `${n} result`, "Halves", "halves", [
      { key: "1", label: "Home", rule: { kind: "result", period, pick: "1" } },
      { key: "X", label: "Draw", rule: { kind: "result", period, pick: "X" } },
      { key: "2", label: "Away", rule: { kind: "result", period, pick: "2" } },
    ]);
    for (const line of [0.5, 1.5]) {
      scoreMarket(`total-${period}-${line}`, `${n} goals ${line}`, "Halves", "halves", [
        { key: "over", label: `Over ${line}`, rule: { kind: "total", period, side: "over", line } },
        { key: "under", label: `Under ${line}`, rule: { kind: "total", period, side: "under", line } },
      ]);
    }
  }

  // Correct score: every score from the current one up to 4 more goals per side.
  {
    const picks: { key: string; label: string; rule: Rule }[] = [];
    for (let h = m.score.home; h <= m.score.home + 4; h++)
      for (let a = m.score.away; a <= m.score.away + 4; a++)
        picks.push({ key: `${h}-${a}`, label: `${h}-${a}`, rule: { kind: "correctScore", home: h, away: a } });
    scoreMarket("correct-score", "Correct score", "Correct score", "correctScore", picks, 3);
  }

  // Scorers
  if (periodOpen(m, "ft")) {
    const lh = remainingLambda(m.lambdaHome, m.minute, "ft");
    const la = remainingLambda(m.lambdaAway, m.minute, "ft");
    const scored = new Set(m.scorers ?? []);
    const anytime: Selection[] = [];
    const first: Selection[] = [];
    const noGoalsYet = m.score.home + m.score.away === 0;
    for (const p of m.players) {
      if (p.onPitch === false || p.goalShare <= 0) continue;
      const lp = (p.side === "home" ? lh : la) * p.goalShare;
      if (!scored.has(p.id)) {
        const prob = 1 - Math.exp(-lp);
        if (offerable(prob, margins.scorers))
          anytime.push({
            id: `scorer-anytime:${p.id}`,
            label: p.name,
            rule: { kind: "scorer", playerId: p.id, type: "anytime" },
            prob,
            odds: priceOf(prob, margins.scorers),
          });
      }
      if (noGoalsYet && lh + la > 0) {
        const prob = (lp / (lh + la)) * (1 - Math.exp(-(lh + la)));
        if (offerable(prob, margins.scorers))
          first.push({
            id: `scorer-first:${p.id}`,
            label: p.name,
            rule: { kind: "scorer", playerId: p.id, type: "first" },
            prob,
            odds: priceOf(prob, margins.scorers),
          });
      }
    }
    const byOdds = (a: Selection, b: Selection) => a.odds - b.odds;
    if (anytime.length) markets.push({ id: "scorer-anytime", name: "Anytime goalscorer", group: "Scorers", family: "scorers", selections: anytime.sort(byOdds) });
    if (first.length) markets.push({ id: "scorer-first", name: "First goalscorer", group: "Scorers", family: "scorers", selections: first.sort(byOdds) });
  }

  // Corners & cards: Poisson on what is left of the match.
  if (periodOpen(m, "ft")) {
    const left = Math.max(0, 90 - m.minute) / 90;
    const countMarket = (kind: "corners" | "cards", expected: number, sofar: number, lines: number[]) => {
      const lambda = expected * left;
      for (const line of lines) {
        if (sofar > line) continue; // already decided
        const need = Math.floor(line - sofar) + 1; // more needed to go over
        let under = 0;
        for (let k = 0; k < need; k++) under += poissonPmf(k, lambda);
        const over = 1 - under;
        const sels: Selection[] = [];
        for (const [side, prob] of [["over", over], ["under", under]] as const) {
          if (!offerable(prob, margins.specials)) continue;
          sels.push({
            id: `${kind}-${line}:${side}`,
            label: `${side === "over" ? "Over" : "Under"} ${line}`,
            rule: { kind, side, line },
            prob,
            odds: priceOf(prob, margins.specials),
          });
        }
        if (sels.length === 2)
          markets.push({
            id: `${kind}-${line}`,
            name: `${kind === "corners" ? "Corners" : "Cards"} ${line}`,
            group: "Corners & cards",
            family: "specials",
            selections: sels,
          });
      }
    };
    countMarket("corners", m.corners.expected, m.corners.sofar, [7.5, 8.5, 9.5, 10.5, 11.5, 12.5]);
    countMarket("cards", m.cards.expected, m.cards.sofar, [2.5, 3.5, 4.5, 5.5]);
  }

  return markets;
}
