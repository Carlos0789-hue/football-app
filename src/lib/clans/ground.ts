/** The clan ground: looks a clan pays for together with gems. Prices are in gems. */
export interface ClanItem {
  /** "stadium:1", "banner:stripes" or "jersey:hoops". */
  key: string;
  kind: "stadium" | "banner" | "jersey";
  name: string;
  price: number;
}

const item = (kind: ClanItem["kind"], id: string, name: string, price: number): ClanItem => ({ key: `${kind}:${id}`, kind, name, price });

/** In building order; each stage needs the one before. */
export const STAGES: ClanItem[] = [
  item("stadium", "1", "First stand", 1_500),
  item("stadium", "2", "Both ends", 3_000),
  item("stadium", "3", "Floodlights", 6_000),
  item("stadium", "4", "Upper tier", 10_000),
  item("stadium", "5", "The roof", 20_000),
];
export const BANNERS: ClanItem[] = [
  item("banner", "stripes", "Stripes", 1_200),
  item("banner", "checks", "Checks", 1_200),
  item("banner", "rays", "Rays", 1_800),
  item("banner", "waves", "Waves", 1_800),
];
/** Patterns in the clan's own colour, worn by everybody in the clan team. */
export const CLAN_JERSEYS: ClanItem[] = [
  item("jersey", "plain", "Classic", 1_000),
  item("jersey", "hoops", "Hoops", 1_500),
  item("jersey", "sash", "Sash", 1_500),
  item("jersey", "chevron", "Chevron", 1_500),
  item("jersey", "pin", "Pinstripe", 2_000),
];

/** One player pays, the whole clan gets the jersey and the matching banner. Not for sale piece by piece. */
export const BUNDLES = [
  { id: "thunder", name: "Thunder" },
  { id: "dragon", name: "Dragon" },
  { id: "jungle", name: "Jungle" },
  { id: "mosaic", name: "Mosaic" },
] as const;
export const BUNDLE_PRICE = 3_000;
export const isBundle = (id: string) => BUNDLES.some((b) => b.id === id);

const ALL = [...STAGES, ...BANNERS, ...CLAN_JERSEYS];
export const clanItem = (key: string) => ALL.find((i) => i.key === key);
export const CHIPS = [50, 100, 250, 500] as const;
export const MIN_CHIP = 10;
