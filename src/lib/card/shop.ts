import { isBundle } from "../clans/ground";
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
  /** Earned by reaching this player level. */
  level?: number;
  /** Earned by finishing this many daily tasks in total. */
  tasks?: number;
  /** Sold in the gem shop (src/lib/gems/catalog.ts), not for coins. */
  gems?: true;
  /** Comes with a ticket for the public cup of the same name (src/lib/cups/cups.ts), and never again. */
  cup?: true;
}

const rank = (name: string) => RANKS.findIndex((r) => r.name === name);

export interface JerseyDesign extends ShopItem {
  /** Colour of the name and number. */
  ink: string;
  /** Outline around the name and number, for jerseys with a busy pattern. */
  outline?: string;
}

/**
 * The jerseys. Everyone starts in black and earns the others. Each has two pictures in public/jerseys: <id>.webp (640 px wide)
 * and <id>-small.webp (160 px), without name and number, which are drawn on top.
 */
export const JERSEYS: JerseyDesign[] = [
  { id: "black", name: "Black", price: 0, ink: "#f3f3f5" },
  { id: "white", name: "White", price: 0, level: 3, ink: "#17171a" },
  { id: "navy", name: "Navy", price: 0, level: 5, ink: "#f3f3f5" },
  { id: "green", name: "Green", price: 0, tasks: 15, ink: "#f3f3f5" },
  { id: "burgundy", name: "Burgundy", price: 0, level: 8, ink: "#f3f3f5" },
  { id: "purple", name: "Purple", price: 0, level: 12, ink: "#f3f3f5" },
  { id: "glacier", name: "Glacier", price: 0, gems: true, ink: "#16303f" },
  { id: "ember", name: "Ember", price: 0, gems: true, ink: "#fff3ea" },
  { id: "contour", name: "Contour", price: 0, gems: true, ink: "#3b2218" },
  { id: "dusk", name: "Dusk", price: 0, gems: true, ink: "#fff4ec" },
  { id: "carbon", name: "Carbon", price: 0, gems: true, ink: "#ffffff" },
  { id: "petals", name: "Petals", price: 0, gems: true, ink: "#6a1d38" },
  { id: "tide", name: "Tide", price: 0, gems: true, ink: "#ffffff" },
  { id: "dazzle", name: "Dazzle", price: 0, gems: true, ink: "#17171b" },
  { id: "cup-winter", name: "Winter Cup", price: 0, cup: true, ink: "#16314f" },
  { id: "cup-floodlight", name: "Floodlight Cup", price: 0, cup: true, ink: "#ffffff" },
  { id: "cup-derby", name: "Derby Cup", price: 0, cup: true, ink: "#ffffff" },
  { id: "cup-comet", name: "Comet Cup", price: 0, cup: true, ink: "#fff6ee" },
  { id: "cup-harbour", name: "Harbour Cup", price: 0, cup: true, ink: "#f6f1e6" },
  { id: "cup-spring", name: "Blossom Cup", price: 0, cup: true, ink: "#163f2a" },
  { id: "cup-pitch", name: "Centre Circle Cup", price: 0, cup: true, ink: "#eafff7" },
  { id: "cup-sunburst", name: "Sunrise Cup", price: 0, cup: true, ink: "#5a1420" },
];

/** The colours a clan can choose for its jersey. */
export const CLAN_COLOURS = [
  { id: "black", name: "Black", main: "#1b1b21", trim: "#c9ced6", ink: "#ffffff" },
  { id: "teal", name: "Teal", main: "#1f6f63", trim: "#0f332e", ink: "#f2efe6" },
  { id: "plum", name: "Plum", main: "#5b2f5e", trim: "#f0b7a4", ink: "#fdf3ef" },
  { id: "tangerine", name: "Tangerine", main: "#e2703a", trim: "#2a1a2e", ink: "#ffffff" },
  { id: "chalk", name: "Chalk", main: "#eceae4", trim: "#3a4a5c", ink: "#1f2933" },
  { id: "slate", name: "Slate", main: "#3c4a5a", trim: "#c8e0d4", ink: "#f3f7f5" },
];

/** A clan jersey's id: "clan-hoops-plum", or "clan-dragon" from a bundle, which has its own colours. */
export const clanJerseyId = (pattern: string, colour: string) =>
  isBundle(pattern) ? `clan-${pattern}` : `clan-${pattern}-${CLAN_COLOURS.some((c) => c.id === colour) ? colour : CLAN_COLOURS[0].id}`;

const CLAN_LOOKS: JerseyDesign[] = [
  { id: "clan-thunder", name: "Thunder", price: 0, ink: "#f4faff" },
  { id: "clan-dragon", name: "Dragon", price: 0, ink: "#f2fffb" },
  { id: "clan-jungle", name: "Jungle", price: 0, ink: "#fff6ef" },
  { id: "clan-mosaic", name: "Mosaic", price: 0, ink: "#16284a" },
  ...["plain", "hoops", "sash", "chevron", "pin"].flatMap((pattern) =>
    CLAN_COLOURS.map((c) => ({ id: clanJerseyId(pattern, c.id), name: c.name, price: 0, ink: c.ink, outline: pattern === "plain" ? undefined : c.main })),
  ),
];

/** The jersey with this id, or the black one for ids we don't know, such as the database's default. */
export const jerseyOf = (id: string) => JERSEYS.find((j) => j.id === id) ?? CLAN_LOOKS.find((j) => j.id === id) ?? JERSEYS[0];

export const LOGOS: ShopItem[] = [
  { id: "futero", name: "Futero", price: 0 },
  { id: "star", name: "Star", price: 200 },
  { id: "bolt", name: "Bolt", price: 200 },
  { id: "flame", name: "Flame", price: 400 },
  { id: "wing", name: "Wing", price: 0, rank: rank("Master") },
  { id: "hex", name: "Hex", price: 0, gems: true },
];

export const SHOP: Record<Slot, ShopItem[]> = { jersey: JERSEYS, logo: LOGOS };

/** What a player has reached so far. */
export interface Reached {
  rank: number;
  level: number;
  /** Daily tasks finished in total. */
  tasks: number;
}

export type Locked = { kind: "locked"; by: keyof Reached; need: number; have: number };
export type Offer = { kind: "wear" } | { kind: "buy"; price: number } | Locked | { kind: "gems" } | { kind: "cup" };

/** What a player can do with an item. `owned` holds keys such as "logo:star". */
export function offerFor(slot: Slot, item: ShopItem, owned: string[], reached: Reached): Offer {
  if (owned.includes(`${slot}:${item.id}`)) return { kind: "wear" };
  if (item.gems) return { kind: "gems" };
  if (item.cup) return { kind: "cup" };
  for (const by of ["rank", "level", "tasks"] as const) {
    const need = item[by];
    if (need !== undefined) return reached[by] >= need ? { kind: "wear" } : { kind: "locked", by, need, have: reached[by] };
  }
  return item.price > 0 ? { kind: "buy", price: item.price } : { kind: "wear" };
}

/** What unlocks an item, e.g. "Level 5" or "4 of 15 tasks". */
export function lockText(o: Locked): string {
  if (o.by === "rank") return `${RANKS[o.need].name} rank`;
  return o.by === "level" ? `Level ${o.need}` : `${o.have} of ${o.need} tasks`;
}

/** The same as a sentence, for the button under an item. */
export function lockHint(o: Locked): string {
  if (o.by === "rank") return `Earned at ${RANKS[o.need].name} rank`;
  return o.by === "level" ? `Reach level ${o.need} (you're level ${o.have})` : `Finish ${o.need - o.have} more daily ${o.need - o.have === 1 ? "task" : "tasks"}`;
}
