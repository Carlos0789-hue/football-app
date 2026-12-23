/** Futero's own banter emotes. They mock results, never clubs, countries or looks. */
export const EMOTES = [
  { id: "crying_fan", glyph: "😭", label: "Crying fan" },
  { id: "popcorn", glyph: "🍿", label: "Popcorn" },
  { id: "calculator", glyph: "🧮", label: "Calculator out" },
  { id: "sleeping_keeper", glyph: "😴", label: "Sleeping keeper" },
  { id: "shush", glyph: "🤫", label: "Shush" },
  { id: "trophy_kiss", glyph: "🏆", label: "Trophy kiss" },
  { id: "red_card", glyph: "🟥", label: "Red card" },
  { id: "bottle_job", glyph: "🍾", label: "Bottle job" },
] as const;

/** Extra emotes from the gem shop, by the item that unlocks them. */
export const EMOTE_PACKS = {
  "emotes:windup": [
    { id: "tiny_violin", glyph: "🎻", label: "Tiny violin" },
    { id: "parked_bus", glyph: "🚌", label: "Parked the bus" },
    { id: "receipts", glyph: "🧾", label: "Kept receipts" },
    { id: "ice_cold", glyph: "🧊", label: "Ice cold" },
    { id: "bye_bye", glyph: "👋", label: "Bye bye" },
    { id: "goat", glyph: "🐐", label: "The GOAT" },
  ],
  "emotes:bignight": [
    { id: "fireworks", glyph: "🎆", label: "Fireworks" },
    { id: "drum", glyph: "🥁", label: "Drum roll" },
    { id: "megaphone", glyph: "📣", label: "Sing up" },
    { id: "gloves", glyph: "🧤", label: "Safe hands" },
    { id: "hat_trick", glyph: "🎩", label: "Hat-trick" },
    { id: "rocket", glyph: "🚀", label: "Top bins" },
  ],
} as const;
export type EmotePack = keyof typeof EMOTE_PACKS;

export interface Emote {
  id: string;
  glyph: string;
  label: string;
}
export type EmoteId = string;

const packOf = new Map<string, EmotePack>(Object.entries(EMOTE_PACKS).flatMap(([pack, list]) => list.map((e) => [e.id, pack as EmotePack] as const)));
const byId = new Map<string, Emote>([...EMOTES, ...Object.values(EMOTE_PACKS).flat()].map((e) => [e.id, e]));
export const emoteById = (id: string) => byId.get(id);
/** The shop item needed to send an emote, or null for the free ones. */
export const packFor = (id: string): EmotePack | null => packOf.get(id) ?? null;
