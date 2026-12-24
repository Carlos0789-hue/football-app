import { jerseyOf } from "@/lib/card/shop";

export interface JerseyProps {
  /** A jersey from lib/card/shop. */
  id: string;
  name?: string;
  number?: number;
  /** Uses the small picture. For jerseys up to about 55 px wide; leave the name out there. */
  small?: boolean;
}

/** The back of a jersey with a player's name and number. Fills the width it is given. */
export function Jersey({ id, name, number, small }: JerseyProps) {
  const jersey = jerseyOf(id);
  const label = (name ?? "").toUpperCase();
  return (
    <span className="relative block aspect-[800/845] w-full" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork that scales with its box */}
      <img src={`/jerseys/${jersey.id}${small ? "-small" : ""}.webp`} alt="" className="block h-full w-full" />
      <svg viewBox="0 0 800 845" className="absolute inset-0 h-full w-full font-display" textAnchor="middle" fill={jersey.ink} stroke={jersey.outline} strokeWidth={jersey.outline ? 10 : undefined} strokeLinejoin="round" paintOrder="stroke">
        {label && (
          <text
            x="400"
            y="222"
            fontSize={label.length > 9 ? 64 : 75}
            fontWeight="680"
            letterSpacing="1"
            style={{ fontStretch: "72%" }}
            // Long names are squeezed to stay between the stripes.
            {...(label.length > 11 ? { textLength: 390, lengthAdjust: "spacingAndGlyphs" as const } : {})}
          >
            {label}
          </text>
        )}
        {number !== undefined && (
          <text x="400" y={label ? 505 : 470} fontSize={label ? 296 : 360} fontWeight="760" style={{ fontStretch: "72%" }}>
            {number}
          </text>
        )}
      </svg>
    </span>
  );
}
