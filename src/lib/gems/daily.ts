import { rng } from "../data/simulate";
import { GEM_ITEMS, type GemItem } from "./catalog";

/**
 * The daily shop: a new shelf every day at midnight in Madrid, the same for
 * everybody. Five regular items a day, and every third day a rare one. The order
 * is shuffled in rounds, so each item comes back once per round and the shop can
 * always say on which day.
 */
export const REGULAR_A_DAY = 5;
export const RARE_EVERY = 3;
/** From this price an item is rare. */
export const RARE_FROM = 1_000;

const RARE = GEM_ITEMS.filter((i) => !i.always && i.price >= RARE_FROM);
const REGULAR = GEM_ITEMS.filter((i) => !i.always && i.price < RARE_FROM);
/** Days until every item has been on the shelf at least once. */
const LONGEST = 2 * Math.max(Math.ceil(REGULAR.length / REGULAR_A_DAY), RARE.length * RARE_EVERY);

const madrid = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });

/** The number of the calendar day in Madrid. */
export function dayNumber(ms: number): number {
  return Date.parse(`${madrid.format(ms)}T00:00:00Z`) / 86_400_000;
}

function shuffled(items: GemItem[], seed: string): GemItem[] {
  const r = rng(seed);
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function shelf(day: number): GemItem[] {
  const days = Math.ceil(REGULAR.length / REGULAR_A_DAY);
  const at = day % days;
  const regular = shuffled(REGULAR, `gems:${Math.floor(day / days)}`).slice(at * REGULAR_A_DAY, (at + 1) * REGULAR_A_DAY);
  if (day % RARE_EVERY !== 0) return regular;
  const turn = day / RARE_EVERY;
  return [shuffled(RARE, `rare:${Math.floor(turn / RARE.length)}`)[turn % RARE.length], ...regular];
}

/** What is on sale today, the rare item first. */
export const todaysShop = (ms: number): GemItem[] => shelf(dayNumber(ms));

const isAlways = (key: string) => !!GEM_ITEMS.find((i) => i.key === key)?.always;

export const onSaleToday = (key: string, ms: number) => isAlways(key) || todaysShop(ms).some((i) => i.key === key);

/** Days until an item is on sale: 0 is today. */
export function daysUntil(key: string, ms: number): number {
  if (isAlways(key)) return 0;
  const today = dayNumber(ms);
  for (let d = 0; d <= LONGEST; d++) if (shelf(today + d).some((i) => i.key === key)) return d;
  return LONGEST;
}

/** The next midnight in Madrid, when the shelf changes. */
export function shopChangesAt(ms: number): number {
  const today = dayNumber(ms);
  let at = Math.ceil(ms / 3_600_000) * 3_600_000;
  while (dayNumber(at) === today) at += 3_600_000;
  return at;
}
