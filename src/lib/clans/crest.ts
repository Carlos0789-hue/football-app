/** The crest builder: our own shapes and symbols, so no real club crest can be copied. */
export interface CrestLook {
  shape: string;
  symbol: string;
  colour: string;
}

interface Part {
  id: string;
  name: string;
  /** Clan level that unlocks it. */
  level?: number;
}

/** Shapes and symbols are drawn on a 48 by 48 grid; symbols are centred on 24, 23. */
export const SHAPES: (Part & { d: string })[] = [
  { id: "shield", name: "Shield", d: "M24 3 42 8v15c0 11-7.5 18-18 22C13.5 41 6 34 6 23V8Z" },
  { id: "circle", name: "Round", d: "M24 3a21 21 0 1 0 0 42 21 21 0 0 0 0-42Z" },
  { id: "diamond", name: "Diamond", d: "M24 2 45 24 24 46 3 24Z" },
  { id: "banner", name: "Banner", d: "M7 4h34v40L24 36 7 44Z", level: 2 },
  { id: "hexagon", name: "Hexagon", d: "M24 2 43 13v22L24 46 5 35V13Z", level: 4 },
];

export const SYMBOLS: (Part & { d: string })[] = [
  { id: "star", name: "Star", d: "m24 12 3.2 7.2 7.8.8-5.8 5.2 1.6 7.7L24 29l-6.8 3.9 1.6-7.7L13 20l7.8-.8Z" },
  { id: "bolt", name: "Bolt", d: "M26 11 15 25h7l-2 11 12-15h-7.5Z" },
  { id: "flame", name: "Flame", d: "M25 10c1 5 8 8 8 15.5A9 9 0 0 1 24 35a9 9 0 0 1-9-9.5c0-4 2.5-6 4-9 1 2 2 3 3 3.5 1-3 1.5-6 3-10Z" },
  { id: "peak", name: "Peak", d: "M11 33 21 15l4.5 8 2.5-4 9 14Z" },
  { id: "tower", name: "Tower", d: "M15 12h4v3h3v-3h4v3h3v-3h4v8l-3 2v12H18V22l-3-2Z", level: 2 },
  { id: "chevrons", name: "Chevrons", d: "m24 11 11 8v5l-11-8-11 8v-5ZM24 22l11 8v5l-11-8-11 8v-5Z", level: 3 },
  { id: "crown", name: "Crown", d: "M13 16l6 5 5-8 5 8 6-5-2.5 16h-17Z", level: 5 },
];

export const CREST_COLOURS: (Part & { fill: string; ink: string })[] = [
  { id: "white", name: "White", fill: "#f1f0ec", ink: "#17171a" },
  { id: "black", name: "Black", fill: "#232327", ink: "#f1f0ec" },
  { id: "red", name: "Red", fill: "#a8323a", ink: "#fbeeee" },
  { id: "blue", name: "Blue", fill: "#2a4f8f", ink: "#eef3fb" },
  { id: "green", name: "Green", fill: "#256b4c", ink: "#ecf7f1" },
  { id: "sky", name: "Sky", fill: "#7fb4d6", ink: "#122430" },
  { id: "orange", name: "Orange", fill: "#d56a34", ink: "#1d1009" },
  { id: "plum", name: "Plum", fill: "#5f3563", ink: "#f8eefa" },
];

/** Accepts a crest only if every part exists and the clan's level has unlocked it. */
export function crestAllowed(look: CrestLook, level: number): boolean {
  const ok = (parts: Part[], id: string) => parts.some((p) => p.id === id && (p.level ?? 1) <= level);
  return ok(SHAPES, look.shape) && ok(SYMBOLS, look.symbol) && ok(CREST_COLOURS, look.colour);
}
