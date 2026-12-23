import { RANKS } from "@/lib/card/ranks";
import { COLOURS } from "@/lib/card/shop";
import { STAT_NAMES } from "@/lib/card/stats";
import { Jersey } from "./Jersey";
import { LOGO_PATHS } from "./logos";

export interface CardFace {
  rank: number;
  number: number;
  shirtName: string;
  shirtNumber: number;
  jersey: string;
  logo: string;
  colour: string;
  /** Pace, dribbling, passing, shooting, defending, physical. Left out on very small cards. */
  stats?: number[];
}

const SHORT = ["Pace", "Drib", "Pass", "Shot", "Def", "Phys"];
/** The inside of the frame in the artwork. */
const INSIDE = "polygon(23.4% 6.7%, 93.3% 6.7%, 93.3% 79.4%, 76.6% 94.7%, 6.7% 94.7%, 6.7% 20.6%)";
const layer = "absolute inset-0 block h-full w-full";
const numberStyle = "tabular absolute top-[12cqw] right-[11.5cqw] font-display text-[19cqw] leading-none font-bold";

/** A player's card. Everything is sized from the card's own width, so it works at any size. */
export function PlayerCard({ face, back = false }: { face: CardFace; back?: boolean }) {
  const rank = RANKS[face.rank];
  const colour = COLOURS.find((c) => c.id === face.colour) ?? COLOURS[0];
  const spoken = `${face.shirtName}, number ${face.shirtNumber}. ${rank.name}, ${face.number}.`;
  const stats = face.stats;
  return (
    <div className="@container w-full">
      {/* eslint-disable @next/next/no-img-element -- fixed-size artwork that scales with the card */}
      <div className="relative aspect-[5/7] w-full text-white">
        <span className="sr-only">
          {spoken}
          {stats && ` ${STAT_NAMES.map((n, i) => `${n} ${stats[i]}`).join(", ")}.`}
        </span>
        <img src={rank.art} alt="" className={layer} />
        {back && stats ? (
          <div aria-hidden>
            <div className="absolute inset-0 bg-[#060609]/85" style={{ clipPath: INSIDE }} />
            <p className={numberStyle}>{face.number}</p>
            <div className="absolute inset-x-[13cqw] top-[38cqw] flex flex-col gap-[3.2cqw]">
              {STAT_NAMES.map((name, i) => (
                <div key={name}>
                  <div className="flex items-baseline justify-between text-[6cqw] leading-[1.3]">
                    <span>{name}</span>
                    <span className="tabular font-bold">{stats[i]}</span>
                  </div>
                  <div className="mt-[0.8cqw] h-[1.2cqw] bg-white/15">
                    <div className="h-full" style={{ width: `${stats[i]}%`, background: rank.light }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div aria-hidden>
            {stats && <div className="absolute inset-0 bg-[linear-gradient(transparent_66%,#060609e6_80%)]" style={{ clipPath: INSIDE }} />}
            <div className="absolute inset-x-[17cqw] top-[30cqw] [mask-image:linear-gradient(#000_72%,transparent_99%)]">
              <Jersey main={colour.main} trim={colour.trim ?? rank.light} ink={colour.ink} rim={rank.light} pattern={face.jersey} name={face.shirtName} number={face.shirtNumber} />
            </div>
            {rank.front && <img src={rank.front} alt="" className={layer} />}
            <svg viewBox="0 0 24 24" className="absolute top-[14cqw] left-[14cqw] w-[18cqw]">
              <path d={LOGO_PATHS[face.logo] ?? LOGO_PATHS.futero} fill="#fff" fillRule="evenodd" />
            </svg>
            <p className={numberStyle}>{face.number}</p>
            <div className="absolute inset-x-0 top-[98cqw] flex h-[6.6cqw] justify-center gap-[1cqw]">
              {Array.from({ length: rank.stars }, (_, i) => (
                <svg key={i} viewBox="0 0 24 24" className="w-[6.6cqw]">
                  <path d="M12 1.5l3.2 7 7.6.8-5.7 5.1 1.6 7.5L12 18l-6.7 3.9 1.6-7.5L1.2 9.3l7.6-.8z" fill={rank.light} />
                </svg>
              ))}
            </div>
            <p className="absolute inset-x-0 top-[105.5cqw] text-center text-[7cqw] leading-[1.2] font-semibold tracking-[0.08em] uppercase [text-shadow:0_0_1.5cqw_#050508]">{rank.name}</p>
            {stats && (
              <div className="absolute top-[115.5cqw] left-[9cqw] grid w-[69cqw] grid-cols-6 text-center [text-shadow:0_0_1.5cqw_#050508]">
                {SHORT.map((name, i) => (
                  <div key={name}>
                    <p className="tabular text-[6.2cqw] leading-[1.1] font-bold">{stats[i]}</p>
                    <p className="text-[4cqw] leading-[1.25] text-white/80">{name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
