/**
 * A selection's rule says, as plain data, when it wins.
 * The same rule is used to price a selection (before and during a match)
 * and to settle it (after the match), so pricing and settlement can never disagree.
 */

export type Side = "home" | "away";
export type Period = "ft" | "1h" | "2h";

export type Rule =
  | { kind: "result"; period: Period; pick: "1" | "X" | "2" }
  | { kind: "doubleChance"; pick: "1X" | "12" | "X2" }
  | { kind: "drawNoBet"; pick: "1" | "2" }
  | { kind: "total"; period: Period; team?: Side; side: "over" | "under"; line: number }
  | { kind: "btts"; period: Period; pick: "yes" | "no" }
  /** Handicap applied to `team`. Whole lines can push (stake returned). */
  | { kind: "handicap"; team: Side; line: number }
  | { kind: "correctScore"; home: number; away: number }
  | { kind: "scorer"; playerId: string; type: "anytime" | "first" }
  | { kind: "corners"; side: "over" | "under"; line: number }
  | { kind: "cards"; side: "over" | "under"; line: number };

/** Outcome of one selection: won, lost, or void (stake returned, counts as odds 1.00 in combos). */
export type Verdict = "won" | "lost" | "void";

export interface Score {
  home: number;
  away: number;
}

export interface Goal {
  minute: number;
  side: Side;
  /** Missing for own goals and unknown scorers. */
  playerId?: string;
  ownGoal?: boolean;
}

/** Everything needed to settle every market of a finished match. */
export interface FinalResult {
  status: "finished" | "abandoned" | "postponed";
  ft: Score;
  ht: Score;
  goals: Goal[];
  /** Players who took part in the match (started or came on). */
  appeared: string[];
  corners: number;
  /** Yellow = 1, red = 2 (standard "booking points" style count kept simple: cards shown). */
  cards: number;
}

/** Score of a period from full-time and half-time scores. */
export function periodScore(r: Pick<FinalResult, "ft" | "ht">, period: Period): Score {
  if (period === "ft") return r.ft;
  if (period === "1h") return r.ht;
  return { home: r.ft.home - r.ht.home, away: r.ft.away - r.ht.away };
}

const cmp = (s: Score) => (s.home > s.away ? "1" : s.home < s.away ? "2" : "X");

function overUnder(value: number, side: "over" | "under", line: number): Verdict {
  if (value === line) return "void"; // whole lines push
  const over = value > line;
  return (side === "over") === over ? "won" : "lost";
}

/**
 * Verdict for goal-based rules given a final score of the relevant period.
 * Pricing calls this for every possible score; settlement calls it once.
 * Returns null for rules that are not decided by the score alone.
 */
export function judgeByScore(rule: Rule, s: Score): Verdict | null {
  switch (rule.kind) {
    case "result":
      return cmp(s) === rule.pick ? "won" : "lost";
    case "doubleChance":
      return rule.pick.includes(cmp(s)) ? "won" : "lost";
    case "drawNoBet": {
      const r = cmp(s);
      if (r === "X") return "void";
      return r === rule.pick ? "won" : "lost";
    }
    case "total": {
      const goals = rule.team ? s[rule.team] : s.home + s.away;
      return overUnder(goals, rule.side, rule.line);
    }
    case "btts": {
      const both = s.home > 0 && s.away > 0;
      return (rule.pick === "yes") === both ? "won" : "lost";
    }
    case "handicap": {
      const own = rule.team === "home" ? s.home : s.away;
      const opp = rule.team === "home" ? s.away : s.home;
      const diff = own + rule.line - opp;
      if (diff === 0) return "void";
      return diff > 0 ? "won" : "lost";
    }
    case "correctScore":
      return s.home === rule.home && s.away === rule.away ? "won" : "lost";
    default:
      return null;
  }
}

/** Which period's score decides a goal-based rule. */
export function rulePeriod(rule: Rule): Period {
  return "period" in rule ? rule.period : "ft";
}

/** Settle one selection against a final result. */
export function settle(rule: Rule, r: FinalResult): Verdict {
  if (r.status !== "finished") return "void";
  const byScore = judgeByScore(rule, periodScore(r, rulePeriod(rule)));
  if (byScore) return byScore;

  switch (rule.kind) {
    case "scorer": {
      if (!r.appeared.includes(rule.playerId)) return "void"; // did not play: stake returned
      const real = [...r.goals].filter((g) => !g.ownGoal && g.playerId).sort((a, b) => a.minute - b.minute);
      if (rule.type === "anytime") return real.some((g) => g.playerId === rule.playerId) ? "won" : "lost";
      return real[0]?.playerId === rule.playerId ? "won" : "lost";
    }
    case "corners":
      return overUnder(r.corners, rule.side, rule.line);
    case "cards":
      return overUnder(r.cards, rule.side, rule.line);
    default:
      throw new Error(`Unhandled rule ${(rule as Rule).kind}`);
  }
}
