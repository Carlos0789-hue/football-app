/** Clan rules that the screens and the server share. The database enforces the same limits. */
export const CLAN_SIZE = 30;
export const FREE_CLANS = 2;
export const STARTERS = 11;
export const MOTTO_MAX = 80;
export const NOTICE_MAX = 200;
export const POT_MAX_STAKE = 1_000;
export const POT_STAKES = [100, 250, 500, 1_000] as const;
/** A pot is on a match in the next days, so it never blocks the clan for weeks. */
export const POT_DAYS = 10;

export type ClanRole = "owner" | "coleader" | "member";
export const ROLE_NAMES: Record<ClanRole, string> = { owner: "Leader", coleader: "Co-leader", member: "Member" };
export const isLeader = (role: ClanRole | null) => role === "owner" || role === "coleader";

export type Outcome = "1" | "X" | "2";
export const isOutcome = (x: unknown): x is Outcome => x === "1" || x === "X" || x === "2";

const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'’&-]*$/u;
const tidy = (s: unknown) => String(s ?? "").normalize("NFC").trim().replace(/\s+/g, " ");
const length = (s: string) => [...s].length;

export type Checked = { ok: true; value: string } | { ok: false; error: string };

export function checkClanName(input: unknown): Checked {
  const value = tidy(input);
  if (length(value) < 3 || length(value) > 24 || !NAME.test(value)) return { ok: false, error: "A clan name needs 3 to 24 letters or numbers." };
  return { ok: true, value };
}

export function checkLine(input: unknown, max: number): Checked {
  const value = tidy(input);
  return length(value) > max ? { ok: false, error: `Keep it to ${max} characters.` } : { ok: true, value };
}

/** Clan level. Level L starts at 75·L·(L−1) XP: 0, 150, 450, 900 … */
export function clanLevel(xp: number): { level: number; into: number; need: number } {
  const start = (l: number) => 75 * l * (l - 1);
  const level = Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 75)) / 2);
  return { level, into: xp - start(level), need: start(level + 1) - start(level) };
}

const DAY = 86_400_000;
const madridDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** The Monday that starts the week of a moment, in Spanish time, as YYYY-MM-DD. */
export function weekOf(ms: number): string {
  const date = madridDate.format(ms);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}
