import { CardFrame, type FrameLook } from "./CardFrame";

export type FootballerTier = "bronze" | "silver" | "gold";

const TIERS: Record<FootballerTier, FrameLook> = {
  bronze: { art: "footballer-bronze", light: "#5a2a14", ink: "#2b1206" },
  silver: { art: "footballer-silver", light: "#3a4256", ink: "#1a2030" },
  gold: { art: "footballer-gold", light: "#6b4a10", ink: "#2d1e04" },
};

export interface FootballerFace {
  tier: FootballerTier;
  rating: number;
  /** GK, DEF, MID or FWD. */
  position: string;
  /** Surname for the shirt. */
  name: string;
  shirtNumber?: number;
  /** The jersey of the user's team. */
  jersey: string;
  /** Three-letter club code. */
  club: string;
}

/** A footballer in team mode: rating, position, jersey and club. `design` swaps the artwork for a promo. */
export function FootballerCard({ face, small, design }: { face: FootballerFace; small?: boolean; design?: FrameLook }) {
  return (
    <div className="w-full">
      <span className="sr-only">{`${face.name}, ${face.position}, ${face.club}, rated ${face.rating}, ${face.tier}.`}</span>
      <CardFrame
        look={design ?? TIERS[face.tier]}
        number={face.rating}
        jersey={{ id: face.jersey, name: face.name, number: face.shirtNumber }}
        label={face.club}
        small={small}
        low={small}
        corner={<p className="ml-[1.6cqw] font-display text-[7.6cqw] leading-[1.2] font-bold tracking-[0.02em]">{face.position}</p>}
      />
    </div>
  );
}
