import type { CompetitionLevel, MatchTier } from "../engine/config";

export interface Club {
  id: string;
  name: string;
  /** Three-letter code shown instead of a badge (no licensed crests). */
  code: string;
  /** Kit colours for the generic shirt icon. */
  colors: [string, string];
  /** Attack and defence strength relative to league average (1 = average). */
  attack: number;
  defence: number;
  /** Clubs whose meeting is a derby or classic (Big Match tier). */
  rivals?: string[];
}

export interface Competition {
  id: string;
  name: string;
  country: string;
  level: CompetitionLevel;
  /** Average goals per team per match in this competition. */
  baseGoals: number;
  homeAdvantage: number;
  /** Knockout competitions mark every knockout tie as a Big Match. */
  knockout?: boolean;
  /** National-team competition (World Cup, Euros, Nations League, qualifiers, friendlies). */
  national?: boolean;
  /** Days with a match in this competition get the higher daily win cap ("big nights"). */
  bigNight?: boolean;
}

export const COMPETITIONS: Competition[] = [
  { id: "laliga", name: "LaLiga", country: "ES", level: "elite", baseGoals: 1.32, homeAdvantage: 1.18 },
  { id: "epl", name: "Premier League", country: "GB", level: "elite", baseGoals: 1.45, homeAdvantage: 1.15 },
  { id: "bundesliga", name: "Bundesliga", country: "DE", level: "elite", baseGoals: 1.58, homeAdvantage: 1.15 },
  { id: "seriea", name: "Serie A", country: "IT", level: "elite", baseGoals: 1.38, homeAdvantage: 1.15 },
  { id: "ligue1", name: "Ligue 1", country: "FR", level: "elite", baseGoals: 1.4, homeAdvantage: 1.15 },
  { id: "ucl", name: "Champions League", country: "EU", level: "elite", baseGoals: 1.5, homeAdvantage: 1.12, knockout: true, bigNight: true },
];

/**
 * Hype tier of a match, which sets the maximum win per bet.
 * Big: national-team games, Champions League knockouts, derbies and classics, and games between two top-4-strength sides.
 * Top: any other game in the top 5 leagues or the Champions League.
 */
export function matchTier(comp: Competition, home: Club, away: Club, opts: { knockout?: boolean } = {}): MatchTier {
  if (comp.national) return "big";
  if (comp.knockout && opts.knockout) return "big";
  if (home.rivals?.includes(away.id) || away.rivals?.includes(home.id)) return "big";
  if (home.attack >= 1.35 && away.attack >= 1.35) return "big";
  return comp.level === "elite" ? "top" : "regular";
}

/** Expected goals for each side from club strengths (simple multiplicative model). */
export function expectedGoals(comp: Competition, home: Club, away: Club) {
  return {
    lambdaHome: comp.baseGoals * home.attack * away.defence * comp.homeAdvantage,
    lambdaAway: (comp.baseGoals * away.attack * home.defence) / comp.homeAdvantage,
  };
}
