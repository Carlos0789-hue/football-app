import type { ReactNode } from "react";
import { Jersey } from "./Jersey";

export interface FrameLook {
  /** public/cards/<art>.webp, and <art>-small.webp for small cards. */
  art: string;
  /** Light behind the jersey. */
  light: string;
  /** Text on the card; white unless the artwork is bright. */
  ink?: string;
  wreath?: boolean;
}

/** The inside of the frame, for anything that has to stay within it. */
export const CARD_CLIP =
  "polygon(49.8% 5.8%, 45.6% 7.1%, 38.4% 8.2%, 34.0% 9.3%, 21.6% 15.3%, 18.3% 16.4%, 14.0% 17.2%, 13.9% 25.8%, 14.6% 27.1%, 14.7% 59.6%, 14.0% 61.0%, 13.1% 61.8%, 13.1% 80.6%, 13.7% 82.2%, 15.0% 82.8%, 22.0% 84.0%, 24.8% 83.9%, 33.3% 85.7%, 43.2% 88.4%, 50.0% 91.3%, 51.6% 90.5%, 56.7% 88.4%, 65.7% 85.9%, 75.1% 83.9%, 77.9% 84.0%, 81.7% 83.5%, 84.9% 82.8%, 86.2% 82.2%, 86.8% 80.6%, 86.8% 61.8%, 85.9% 61.0%, 85.2% 59.6%, 85.3% 27.1%, 86.0% 25.8%, 85.9% 17.2%, 83.3% 16.8%, 78.3% 15.3%, 65.9% 9.3%, 62.2% 8.3%, 54.3% 7.1%)";

export interface CardFrameProps {
  look: FrameLook;
  /** Rating, top right. */
  number: number;
  jersey: { id: string; name: string; number?: number };
  /** Top left: a logo, or a footballer's position. Left out on small cards. */
  corner: ReactNode;
  /** Bottom line: the rank, or a footballer's club. Left out on small cards. */
  label: string;
  /** For cards up to about 120 px wide. */
  small?: boolean;
  /** Moving light on the artwork, under the jersey and the text. */
  motion?: ReactNode;
  /** Small cards only: moves the jersey down, so the rating stands free above it. */
  low?: boolean;
  /** Replaces the front, e.g. with the stats on the back. */
  children?: ReactNode;
}

/** One card, for players and footballers alike. Everything is sized from the card's own width. */
export function CardFrame({ look, number, jersey, corner, label, small, low, motion, children }: CardFrameProps) {
  const { ink = "#fff", wreath, light } = look;
  const shadow = look.ink ? "0 0 1.8cqw #fff8" : "0 0 2.4cqw #000c, 0 0.4cqw 0.8cqw #000a";
  return (
    <div className="@container w-full" aria-hidden>
      <div className="relative aspect-[3/4] w-full" style={{ color: ink }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size artwork that scales with the card */}
        <img src={`/cards/${look.art}${small ? "-small" : ""}.webp`} alt="" className="absolute inset-0 block h-full w-full" />
        {!children && motion}
        {children}
        {!children && (
          <>
            <div
              className={`absolute left-1/2 -translate-x-1/2 ${wreath ? "top-[28.8cqw] w-[60cqw]" : low ? "top-[38cqw] w-[71cqw]" : "top-[27.2cqw] w-[71cqw]"}`}
              style={{ filter: `drop-shadow(0 0 2.2cqw ${light}66) drop-shadow(0 1.6cqw 2.6cqw #000b)` }}
            >
              <Jersey id={jersey.id} name={small ? undefined : jersey.name} number={jersey.number} />
            </div>
            {!small && (
              <>
                <div className="absolute top-[19.1cqw] left-[13.7cqw]" style={{ textShadow: shadow }}>{corner}</div>
                <p
                  className={`absolute inset-x-0 text-center font-display leading-[1.1] font-[680] tracking-[0.08em] whitespace-nowrap uppercase ${wreath ? "top-[113.4cqw] text-[5.6cqw]" : "top-[107cqw] text-[7cqw]"}`}
                  style={{ textShadow: look.ink ? "none" : "0 0 1.6cqw #000, 0 0 1.6cqw #000, 0 0.3cqw 0.6cqw #000" }}
                >
                  {label}
                </p>
              </>
            )}
          </>
        )}
        <p
          className={`tabular absolute font-display leading-none font-bold tracking-[-0.02em] ${low ? "top-[16.5cqw] right-[14.5cqw] text-[22cqw]" : small ? "top-[14cqw] right-[12cqw] text-[23cqw]" : "top-[19.5cqw] right-[15cqw] text-[15cqw]"}`}
          style={{ textShadow: shadow }}
        >
          {number}
        </p>
      </div>
    </div>
  );
}
