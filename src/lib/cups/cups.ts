import { COMPETITIONS } from "../data/competitions";
import { upcoming, type Fixture } from "../data/fixtures";
import type { FinalResult } from "../engine/rules";
import { outcomeOf, scorePicks, type DuelPick } from "../duels/duels";
import { checkClanName, type Checked } from "../clans/rules";

/**
 * Cups. In a clan, one member pays gems and every member joins free. In a public cup
 * everybody has a ticket: paid with gems or earned with daily tasks, always with the
 * cup's own jersey. A winner gets a trophy and their name on the winners list, never
 * gems, coins or anything else of value: a paid entry with a prize would be gambling.
 */
export const CLAN_CUP_PRICE = 800;
export const TICKET_PRICE = 300;
/** Daily tasks that earn a ticket, finished while tickets are on sale. */
export const TICKET_TASKS = 15;
export type CupFormat = "knockout" | "league";
export const CUP_PICKS = [3, 5, 8] as const;
export const CUP_ROUNDS = [3, 5, 8] as const;
export const MIN_PLAYERS = 3;
export const OPEN_DAYS = 14;
export const MAX_GOALS = 80;
/** Everybody gets at least this long to pick once a round opens. */
const NOTICE = 12 * 3_600_000;
/** In a public cup it is longer, so one round falls in about one week. */
export const PUBLIC_NOTICE = 48 * 3_600_000;

export interface CupRules {
  name: string;
  format: CupFormat;
  rounds: number;
  competition: string;
  picks: number;
}

export const CUP_COMPETITIONS = [{ id: "all", name: "All top matches" }, ...COMPETITIONS.map((c) => ({ id: c.id, name: c.name }))];
export const competitionName = (id: string) => CUP_COMPETITIONS.find((c) => c.id === id)?.name ?? "All top matches";

export function checkCup(v: CupRules): Checked {
  const name = checkClanName(v.name);
  if (!name.ok) return { ok: false, error: "A cup name needs 3 to 24 letters or numbers." };
  const fine =
    (v.format === "knockout" || v.format === "league") &&
    CUP_ROUNDS.some((r) => r === v.rounds) &&
    CUP_PICKS.some((p) => p === v.picks) &&
    CUP_COMPETITIONS.some((c) => c.id === v.competition);
  return fine ? name : { ok: false, error: "Something in the cup's rules isn't right. Try again." };
}

/** The matches of a round that opens now, or null when the calendar has too few left. */
export function roundMatches(rules: Pick<CupRules, "competition" | "picks">, now: number, notice = NOTICE): Fixture[] | null {
  const list = upcoming(now + notice)
    .filter((f) => (rules.competition === "all" ? f.tier !== "regular" : f.competitionId === rules.competition))
    .slice(0, rules.picks);
  return list.length === rules.picks ? list : null;
}

export const knockoutRounds = (players: number) => Math.max(2, Math.ceil(Math.log2(players)));

export function roundName(format: CupFormat, round: number, rounds: number): string {
  if (format === "league") return `Round ${round} of ${rounds}`;
  return ["Final", "Semi-finals", "Quarter-finals", "Round of 16", "Round of 32"][rounds - round] ?? `Round ${round}`;
}

/** Correct picks, and how far the goals guess is from the goals of the finished matches. */
export function cupScore(picks: Record<string, DuelPick>, goals: number, results: Record<string, FinalResult | undefined>): { score: number; off: number } {
  const total = Object.keys(picks).reduce((n, id) => n + (results[id] ? results[id].ft.home + results[id].ft.away : 0), 0);
  return { score: scorePicks(picks, results), off: Math.abs(goals - total) };
}

export { outcomeOf, type DuelPick };

export interface TableRow {
  id: string;
  seed: number;
  score: number;
  /** Goals off over all finished rounds; a missed round counts as 20, as in finish_cup_round(). */
  off: number;
}

/** League order, the same as in finish_cup_round(). */
export const byRank = (a: TableRow, b: TableRow) => b.score - a.score || a.off - b.off || a.seed - b.seed;

const DAY = 86_400_000;
const EVERY = 14 * DAY;
/** Friday 8 January 2027, noon in Madrid. */
const FIRST_START = Date.UTC(2027, 0, 8, 11);

export interface PublicCup {
  /** Also its jersey, "cup-<id>", and its pictures in public/cups. */
  id: string;
  name: string;
  about: string;
  /** Tickets are on sale from here until the first kick-off after `starts`. */
  opens: number;
  starts: number;
}

/** One public cup every two weeks. Each has a jersey of its own that is never sold again, so a cup is used once. */
export const PUBLIC_CUPS: PublicCup[] = [
  { id: "winter", name: "Winter Cup", about: "Cold hands, warm heads. The first cup of the year." },
  { id: "floodlight", name: "Floodlight Cup", about: "For the nights when only the pitch is lit." },
  { id: "derby", name: "Derby Cup", about: "Half red, half blue. Pick a side." },
  { id: "comet", name: "Comet Cup", about: "It comes by once. Then it's gone." },
  { id: "harbour", name: "Harbour Cup", about: "Salt air, short corners." },
  { id: "spring", name: "Blossom Cup", about: "The run-in starts here." },
  { id: "pitch", name: "Centre Circle Cup", about: "Everything starts on the spot." },
  { id: "sunburst", name: "Sunrise Cup", about: "The last cup before summer." },
].map((c, i) => ({ ...c, opens: i ? FIRST_START + (i - 1) * EVERY : Date.UTC(2026, 11, 24), starts: FIRST_START + i * EVERY }));

export const PUBLIC_RULES = { format: "league", rounds: 3, competition: "all", picks: 5 } as const;

export const publicCup = (id: string | null) => PUBLIC_CUPS.find((c) => c.id === id);
/** The cup with tickets on sale, going by the calendar. Between two cups it is the next one. */
export const cupOnSale = (now: number) => PUBLIC_CUPS.find((c) => c.opens <= now && now < c.starts);

/** The first round of a public cup: the first top matches after its start. */
export function firstRound(cup: PublicCup): Fixture[] | null {
  // Only sell tickets for a cup whose later rounds have matches too.
  return roundMatches(PUBLIC_RULES, cup.starts + 21 * DAY, 0) && roundMatches(PUBLIC_RULES, cup.starts, 0);
}
