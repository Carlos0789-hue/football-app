/** Minimum age for Futero (decided Dec 2026). */
export const MIN_AGE = 18;

export interface BirthDate {
  year: number;
  month: number; // 1..12
  day: number;
}

/** A real calendar date (rejects 31 February and the like). */
export function isValidDate({ year, month, day }: BirthDate): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/** Whole years of age on a given day. */
export function ageOn(b: BirthDate, today: BirthDate): number {
  let age = today.year - b.year;
  if (today.month < b.month || (today.month === b.month && today.day < b.day)) age--;
  return age;
}

export function todayParts(now: Date = new Date()): BirthDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function isAdult(b: BirthDate, today: BirthDate = todayParts()): boolean {
  return isValidDate(b) && b.year > 1900 && ageOn(b, today) >= MIN_AGE;
}

export function toIso({ year, month, day }: BirthDate): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Usernames: 3–20 lowercase letters, digits or underscores (same rule as the database). */
export const USERNAME = /^[a-z0-9_]{3,20}$/;
