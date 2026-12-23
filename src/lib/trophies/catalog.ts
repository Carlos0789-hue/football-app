/**
 * Every trophy in Futero. Names and shapes are our own: no real competition's
 * trophy is copied. Trophies stay forever, across every season reset, so never
 * reuse or rename an id once players can have won it.
 */

/** Won once, from a player's own results. Worked out in rules.ts. */
export const CAREER_TROPHIES = [
  { id: "opening-goal", name: "Opening Goal", how: "Win your first bet.", goal: 1 },
  { id: "bragging-rights", name: "Bragging Rights", how: "Beat a friend in a friend bet.", goal: 1 },
  { id: "perfect-combo", name: "Perfect Combo", how: "Win a combo with 4 or more picks.", goal: 1 },
  { id: "on-fire", name: "On Fire", how: "Win 5 bets in a row at odds of 1.30 or more.", goal: 5 },
  { id: "giant-killer", name: "Giant Killer", how: "Win a single bet at odds of 5.00 or more.", goal: 1 },
  { id: "crystal-ball", name: "Crystal Ball", how: "Call the exact score of a match.", goal: 1 },
  { id: "derby-boss", name: "Derby Boss", how: "Beat 5 different friends.", goal: 5 },
  { id: "big-stage", name: "Big Stage", how: "Win a bet on 10 different Big Matches.", goal: 10 },
  { id: "clean-sheet", name: "Clean Sheet", how: "Win every bet in a week, Monday to Sunday, with at least 5 at odds of 1.30 or more.", goal: 5 },
  { id: "grand-tour", name: "Grand Tour", how: "Win a bet in all 5 top leagues and the Champions League.", goal: 6 },
  { id: "in-form", name: "In Form", how: "Finish 4 weeks in a row in profit, with at least 3 bets each week.", goal: 4 },
  { id: "century", name: "Century", how: "Win 100 bets. Up to 5 wins a day count.", goal: 100 },
] as const;

/** Handed out when a season closes. A player can win one again every season. */
export const SEASON_TROPHIES = [
  { id: "season-podium", name: "Podium", how: "Finish a season 2nd or 3rd in the world." },
  { id: "season-champion", name: "Season Champion", how: "Finish a season 1st in the world." },
  { id: "season-friends", name: "Best of Friends", how: "Finish a season 1st among your friends." },
  { id: "season-team", name: "Best Eleven", how: "Finish a season with the most points in team mode." },
] as const;

/** Left out of the cabinet until someone wins it. Take it out of here when team mode goes live. */
export const NOT_SHOWN_YET: readonly string[] = ["season-team"];

export type CareerId = (typeof CAREER_TROPHIES)[number]["id"];
export type SeasonId = (typeof SEASON_TROPHIES)[number]["id"];
export type TrophyId = CareerId | SeasonId;

/** "2027-01" → "January 2027". */
export function seasonName(season: string): string {
  const [year, month] = season.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
