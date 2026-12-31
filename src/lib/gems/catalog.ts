import type { Promo } from "../squad/promos";

/**
 * The gem shop. Gems buy looks and nothing else: no item here may ever touch
 * coins, stats, points, odds or limits. Every item is shown in full before it is
 * bought, there are no packs with unknown contents.
 */
export const GEMS_PER_EURO = 100;
/** What a gem price is worth in money. Shown next to every price. */
export const euros = (gems: number) => (gems / GEMS_PER_EURO).toLocaleString("en-IE", { style: "currency", currency: "EUR" });
/** Monthly spending limits a player can choose, in euros. */
export const SPEND_LIMITS = [5, 10, 20, 50, 100] as const;

export type GemKind = "effect" | "edition" | "frame" | "name" | "kit" | "celebration" | "emotes";
/** Looks a player puts on; one of each at a time. */
export type LookSlot = "effect" | "frame" | "name" | "celebration";

export interface GemItem {
  /** Ownership key, e.g. "effect:frost". The part after the colon is the look's id. */
  key: string;
  kind: GemKind;
  name: string;
  /** What it does, in one line. */
  about: string;
  /** Gems. */
  price: number;
  /** Size of a limited, numbered run. Never raised once it is on sale. */
  limit?: number;
  /** Always on sale, never on the daily shelf: jerseys everyone can also earn. */
  always?: true;
}

const item = (kind: GemKind, key: string, name: string, price: number, about: string, limit?: number): GemItem => ({ kind, key, name, price, about, limit });

/** An earnable jersey right away, below every jersey that is only for gems. */
export const EARLY_JERSEY = 400;

export const GEM_ITEMS: GemItem[] = [
  item("effect", "effect:floodlight", "Floodlight", 500, "A stadium at night, with two beams sweeping the pitch."),
  item("effect", "effect:frost", "Frost", 900, "Ice grows in from the corners while snow drifts down."),
  item("effect", "effect:ember", "Ember", 900, "Sparks rise from the fire at your feet."),
  item("effect", "effect:stardust", "Stardust", 1200, "A band of rose stars that never stops glittering."),
  item("effect", "effect:aurora", "Aurora", 2000, "Northern lights behind your jersey. Your number is printed on it.", 500),

  item("frame", "frame:stitch", "Stitch", 200, "A sewn ring around your picture."),
  item("frame", "frame:kickoff", "Kick-off", 250, "The centre circle, with the ball going round."),
  item("frame", "frame:double", "Double pass", 350, "Two rings turning against each other."),
  item("frame", "frame:laces", "Laces", 250, "Boot laces, crossed all the way round."),
  item("frame", "frame:armband", "Armband", 250, "Striped like a captain's armband."),
  item("frame", "frame:prism", "Prism", 1200, "A cut-glass ring that catches the light.", 500),

  item("name", "name:chrome", "Chrome", 300, "Polished metal with a passing shine."),
  item("name", "name:ice", "Ice", 200, "Pale blue, fading to white."),
  item("name", "name:sunset", "Sunset", 200, "Orange into pink."),
  item("name", "name:pitch", "Pitch", 200, "Fresh-cut green."),

  item("name", "name:dusk", "Dusk", 200, "Violet into rose."),
  item("name", "name:lagoon", "Lagoon", 200, "Deep teal with a bright edge."),
  item("name", "name:cherry", "Cherry", 200, "Dark red into blossom."),
  item("name", "name:sand", "Sand", 200, "Warm, pale and calm."),

  ...["White", "Navy", "Green", "Burgundy", "Purple"].map(
    (name): GemItem => ({ ...item("kit", `jersey:${name.toLowerCase()}`, `${name} jersey`, EARLY_JERSEY, "Everyone can earn it by playing. This way you wear it today."), always: true }),
  ),
  item("kit", "jersey:contour", "Contour jersey", 600, "Drawn like a hiking map."),
  item("kit", "jersey:dazzle", "Dazzle jersey", 600, "Sharp zigzags, black on white."),
  item("kit", "jersey:petals", "Petals jersey", 700, "Blossom gathering at the hem."),
  item("kit", "jersey:tide", "Tide jersey", 700, "Layers of deep water."),
  item("kit", "jersey:carbon", "Carbon jersey", 700, "Woven carbon with red sides."),
  item("kit", "jersey:dusk", "Dusk jersey", 800, "The last light of the evening."),
  item("kit", "jersey:glacier", "Glacier jersey", 800, "Cracked ice under fresh snow."),
  item("kit", "jersey:ember", "Ember jersey", 1000, "Glowing cracks in black stone."),
  item("kit", "logo:hex", "Hex logo", 200, "A logo for your card."),

  item("celebration", "celebration:tape", "Ticker tape", 300, "Paper rains down from the stands."),
  item("celebration", "celebration:red", "Red card", 400, "Off you go. They're shown a red card."),
  item("celebration", "celebration:lights", "Lights out", 400, "The floodlights go out one by one. Goodnight."),
  item("celebration", "celebration:top", "Top corner", 500, "The ball flies into the top corner."),
  item("celebration", "celebration:bus", "Victory bus", 1000, "Your open-top bus drives through their screen."),

  item("emotes", "emotes:windup", "Wind-up pack", 300, "Six emotes for after a win."),
  item("emotes", "emotes:bignight", "Big night pack", 300, "Six emotes for matchday."),
];

/** The looks of a promo's three editions, in the promo's own order: star first. */
export const EDITION_STYLES = [
  { id: "storm", name: "Storm", price: 1500, limit: 500 },
  { id: "beam", name: "Beam", price: 700, limit: undefined },
  { id: "foil", name: "Foil", price: 400, limit: undefined },
] as const;
export type EditionStyle = (typeof EDITION_STYLES)[number]["id"];

export interface EditionLook {
  style: EditionStyle;
  /** Index in EDITION_LIGHTS: the promo's colours. */
  tone: number;
}

/** One colour set per promo, by its light. The artwork is public/cards/edition-<style>-<tone>.webp. */
export const EDITION_LIGHTS = ["#8fc7e8", "#e58a6b", "#a8c59a", "#a99be0", "#e9e4d8", "#d9809b", "#a9b4c4", "#f0a35e", "#7fb0e6", "#b79ad6"] as const;

/** The card a footballer gets with an edition. */
export const editionDesign = (e: EditionLook) => ({ art: `edition-${e.style}-${e.tone}`, light: EDITION_LIGHTS[e.tone] });

/** Everything a promo edition is, worked out from its id and its place in the promo. */
export function editionItems(p: Promo, footballer: (playerId: string) => string): GemItem[] {
  return p.editions.map((e, i) => {
    const s = EDITION_STYLES[i];
    return item("edition", `edition:${e.id}`, `${footballer(e.playerId)} ${s.name}`, s.price, `${p.name} edition. Rating, points and coins stay the same.`, s.limit);
  });
}

export function editionLook(p: Promo, editionId: string): EditionLook | null {
  const i = p.editions.findIndex((e) => e.id === editionId);
  return i < 0 ? null : { style: EDITION_STYLES[i].id, tone: (p.number - 1) % EDITION_LIGHTS.length };
}

export const gemItem = (key: string) => GEM_ITEMS.find((i) => i.key === key);
export const idOf = (key: string) => key.slice(key.indexOf(":") + 1);
export const isLookSlot = (s: string): s is LookSlot => s === "effect" || s === "frame" || s === "name" || s === "celebration";

/** The card designs sold for gems. They swap the artwork and never the rating or the rank's name. */
export const CARD_DESIGNS: Record<string, { art: string; light: string }> = {
  floodlight: { art: "gem-floodlight", light: "#c6dcff" },
  frost: { art: "gem-frost", light: "#bfe6fa" },
  ember: { art: "gem-ember", light: "#ff9a54" },
  stardust: { art: "gem-stardust", light: "#ffd3da" },
  aurora: { art: "gem-aurora", light: "#8ff0cb" },
};
