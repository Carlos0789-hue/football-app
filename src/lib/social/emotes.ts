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

export type EmoteId = (typeof EMOTES)[number]["id"];
const byId = new Map<string, (typeof EMOTES)[number]>(EMOTES.map((e) => [e.id, e]));
export const emoteById = (id: string) => byId.get(id);
