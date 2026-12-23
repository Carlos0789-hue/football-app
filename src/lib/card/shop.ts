import { RANKS } from "./ranks";

/** Everything here only changes how the card looks, never its stats. */
export type Slot = "jersey" | "logo" | "colour";

export interface ShopItem {
  id: string;
  name: string;
  /** Coins; 0 is free. */
  price: number;
  /** Earned by reaching this rank instead of being bought. */
  rank?: number;
  /** Sold in the gem shop (src/lib/gems/catalog.ts), not for coins. */
  gems?: true;
}

const rank = (name: string) => RANKS.findIndex((r) => r.name === name);

export const JERSEYS: ShopItem[] = [
  { id: "plain", name: "Classic", price: 0 },
  { id: "hoops", name: "Hoops", price: 300 },
  { id: "sash", name: "Sash", price: 500 },
  { id: "chevron", name: "Chevron", price: 800 },
  { id: "pin", name: "Pinstripe", price: 0, rank: rank("Skilled") },
  { id: "shards", name: "Shards", price: 0, gems: true },
];

export const LOGOS: ShopItem[] = [
  { id: "futero", name: "Futero", price: 0 },
  { id: "star", name: "Star", price: 200 },
  { id: "bolt", name: "Bolt", price: 200 },
  { id: "flame", name: "Flame", price: 400 },
  { id: "wing", name: "Wing", price: 0, rank: rank("Master") },
  { id: "hex", name: "Hex", price: 0, gems: true },
];

export const COLOURS: (ShopItem & { main: string; trim: string | null; ink: string })[] = [
  { id: "black", name: "Black", price: 0, main: "#111116", trim: null, ink: "#ffffff" },
  { id: "teal", name: "Teal", price: 0, main: "#1f6f63", trim: "#123c37", ink: "#f2efe6" },
  { id: "plum", name: "Plum", price: 0, main: "#5b2f5e", trim: "#f0b7a4", ink: "#fdf3ef" },
  { id: "tangerine", name: "Tangerine", price: 0, main: "#e2703a", trim: "#2a1a2e", ink: "#1d1220" },
  { id: "chalk", name: "Chalk", price: 0, main: "#eceae4", trim: "#3a4a5c", ink: "#1f2933" },
  { id: "slate", name: "Slate", price: 0, main: "#3c4a5a", trim: "#c8e0d4", ink: "#f3f7f5" },
];

export const SHOP: Record<Slot, ShopItem[]> = { jersey: JERSEYS, logo: LOGOS, colour: COLOURS };

export type Offer = { kind: "wear" } | { kind: "buy"; price: number } | { kind: "locked"; rank: number } | { kind: "gems" };

/** What a player can do with an item. `owned` holds keys such as "jersey:hoops". */
export function offerFor(slot: Slot, item: ShopItem, owned: string[], currentRank: number): Offer {
  if (owned.includes(`${slot}:${item.id}`)) return { kind: "wear" };
  if (item.gems) return { kind: "gems" };
  if (item.rank !== undefined) return currentRank >= item.rank ? { kind: "wear" } : { kind: "locked", rank: item.rank };
  return item.price > 0 ? { kind: "buy", price: item.price } : { kind: "wear" };
}
