import type { ReactNode } from "react";
import { RANKS } from "@/lib/card/ranks";
import { STAT_NAMES } from "@/lib/card/stats";
import { CARD_CLIP, CardFrame, type FrameLook } from "./CardFrame";
import { LOGO_PATHS } from "./logos";

export interface CardFace {
  rank: number;
  number: number;
  shirtName: string;
  shirtNumber: number;
  jersey: string;
  logo: string;
  /** Pace, dribbling, passing, shooting, defending, physical. Shown on the back. Leave out for small cards in lists. */
  stats?: number[];
}

/** A player's own card: logo, jersey, rating and rank on the front, stats on the back. */
export function PlayerCard({ face, back = false, design, full, motion }: { face: CardFace; back?: boolean; design?: FrameLook; /** Shows name, logo and rank even without stats. */ full?: boolean; /** Moving light for a design. */ motion?: ReactNode }) {
  const rank = RANKS[face.rank];
  const stats = face.stats;
  return (
    <div className="w-full">
      <span className="sr-only">
        {`${face.shirtName}, number ${face.shirtNumber}. ${rank.name}, ${face.number}.`}
        {stats && ` ${STAT_NAMES.map((n, i) => `${n} ${stats[i]}`).join(", ")}.`}
      </span>
      <CardFrame
        look={design ?? rank}
        motion={motion}
        number={face.number}
        jersey={{ id: face.jersey, name: face.shirtName, number: face.shirtNumber }}
        label={rank.name}
        small={!stats && !full}
        corner={
          <svg viewBox="0 0 24 24" className="w-[15.8cqw] [filter:drop-shadow(0_0_1.6cqw_#000c)]">
            <path d={LOGO_PATHS[face.logo] ?? LOGO_PATHS.futero} fill="currentColor" fillRule="evenodd" />
          </svg>
        }
      >
        {back && stats && (
          <>
            <div className="absolute inset-0 bg-[#060609]/80" style={{ clipPath: CARD_CLIP }} />
            <div className="absolute inset-x-[20cqw] top-[39cqw] flex flex-col gap-[2.8cqw] text-white">
              {STAT_NAMES.map((name, i) => (
                <div key={name}>
                  <div className="flex items-baseline justify-between text-[5.6cqw] leading-[1.3]">
                    <span>{name}</span>
                    <span className="tabular font-bold">{stats[i]}</span>
                  </div>
                  <div className="mt-[0.7cqw] h-[1.1cqw] bg-white/15">
                    <div className="h-full" style={{ width: `${stats[i]}%`, background: (design ?? rank).light }} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardFrame>
    </div>
  );
}
