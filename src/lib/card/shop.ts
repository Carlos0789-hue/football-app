import { RANKS } from "./ranks";

/** Everything here only changes how the card looks, never its stats. */
export type Slot = "jersey" | "logo";

export interface ShopItem {
  id: string;
  name: string;
  /** Coins; 0 is free. */
  price: number;
  /** Earned by reaching this rank instead of being bought. */
  rank?: number;
  /** Not on sale yet (gem items, after the beta). */
  later?: true;
}

const rank = (name: string) => RANKS.findIndex((r) => r.name === name);

export interface JerseyDesign extends ShopItem {
  /** Colour of the name and number. */
  ink: string;
  /** Outline around the name and number, for jerseys with a busy pattern. */
  outline?: string;
}

/**
 * The jerseys. Each has two pictures in public/jerseys: <id>.webp (640 px wide)
 * and <id>-small.webp (160 px), without name and number, which are drawn on top.
 */
export const JERSEYS: JerseyDesign[] = [
  { id: "black", name: "Black", price: 0, ink: "#f3f3f5" },
  { id: "white", name: "White", price: 0, ink: "#17171a" },
  { id: "navy", name: "Navy", price: 0, ink: "#f3f3f5" },
  { id: "green", name: "Green", price: 0, ink: "#f3f3f5" },
  { id: "burgundy", name: "Burgundy", price: 0, ink: "#f3f3f5" },
  { id: "purple", name: "Purple", price: 0, ink: "#f3f3f5" },
];

/** The jersey with this id, or the black one for ids we don't know, such as the database's default. */
export const jerseyOf = (id: string) => JERSEYS.find((j) => j.id === id) ?? JERSEYS[0];

export const LOGOS: ShopItem[] = [
  { id: "futero", name: "Futero", price: 0 },
  { id: "star", name: "Star", price: 200 },
  { id: "bolt", name: "Bolt", price: 200 },
  { id: "flame", name: "Flame", price: 400 },
  { id: "wing", name: "Wing", price: 0, rank: rank("Master") },
  { id: "hex", name: "Hex", price: 0, later: true },
];

export const SHOP: Record<Slot, ShopItem[]> = { jersey: JERSEYS, logo: LOGOS };

export type Offer = { kind: "wear" } | { kind: "buy"; price: number } | { kind: "locked"; rank: number } | { kind: "later" };

/** What a player can do with an item. `owned` holds keys such as "logo:star". */
export function offerFor(slot: Slot, item: ShopItem, owned: string[], currentRank: number): Offer {
  if (item.later) return { kind: "later" };
  if (owned.includes(`${slot}:${item.id}`)) return { kind: "wear" };
  if (item.rank !== undefined) return currentRank >= item.rank ? { kind: "wear" } : { kind: "locked", rank: item.rank };
  return item.price > 0 ? { kind: "buy", price: item.price } : { kind: "wear" };
}
