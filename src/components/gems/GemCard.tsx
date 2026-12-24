import type { ReactNode } from "react";
import type { FrameLook } from "@/components/card/CardFrame";
import { PlayerCard, type CardFace } from "@/components/card/PlayerCard";
import "./gems.css";

/** Repeatable pseudo-random numbers, so server and browser draw the same picture. */
export function spread(seed: number, count: number): number[] {
  let s = seed;
  return Array.from({ length: count }, () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  });
}

/** Two decimals: enough for a drawing, and the same text on server and browser. */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** The card designs sold for gems. They swap the artwork and never the rating or the rank's name. */
const DESIGNS: Record<string, FrameLook> = {
  floodlight: { art: "gem-floodlight", light: "#c6dcff" },
  frost: { art: "gem-frost", light: "#bfe6fa" },
  ember: { art: "gem-ember", light: "#ff9a54" },
  stardust: { art: "gem-stardust", light: "#ffd3da" },
  aurora: { art: "gem-aurora", light: "#8ff0cb" },
};

/** Everything inside the frame of these five, right up to its inner edge. */
const INSIDE =
  "polygon(50.0% 4.7%, 46.6% 5.5%, 42.7% 5.8%, 38.3% 6.3%, 33.5% 7.3%, 28.2% 9.0%, 22.8% 11.1%, 18.0% 13.1%, 14.6% 13.9%, 10.8% 14.6%, 10.8% 79.2%, 11.3% 80.7%, 12.6% 82.0%, 15.0% 83.2%, 18.4% 84.2%, 27.7% 86.5%, 37.4% 89.3%, 44.7% 92.1%, 50.0% 94.5%, 55.3% 92.1%, 62.6% 89.3%, 72.3% 86.5%, 81.6% 84.2%, 85.0% 83.2%, 87.4% 82.0%, 88.7% 80.7%, 89.2% 79.2%, 89.2% 14.6%, 85.4% 13.9%, 82.0% 13.1%, 77.2% 11.1%, 71.8% 9.0%, 66.5% 7.3%, 61.7% 6.3%, 57.3% 5.8%, 53.4% 5.5%)";

/** A player's card in the design they wear, or in their rank's own. The full-size front moves; small cards are still. */
export function GemCard({ face, back = false, effect, serial, still = false, full }: { face: CardFace; back?: boolean; full?: boolean; effect: string | null | undefined; serial?: number | null; still?: boolean }) {
  const design = effect ? DESIGNS[effect] : undefined;
  const Motion = effect && !still && !back ? MOTION[effect] : undefined;
  return (
    <div className="@container relative w-full">
      <PlayerCard face={face} back={back} design={design} full={full} motion={Motion && <div className="absolute inset-0 overflow-hidden" style={{ clipPath: INSIDE }}><Motion /></div>} />
      {design && !back && serial != null && (
        <span aria-hidden className="tabular pointer-events-none absolute top-[78cqw] right-[16.8cqw] text-[3.6cqw] leading-none font-semibold tracking-[0.12em] text-white/85 [writing-mode:vertical-rl]">No. {serial}</span>
      )}
    </div>
  );
}

const full = "absolute inset-0 h-full w-full";

function Frost() {
  const p = spread(11, 48);
  return (
    <svg viewBox="0 0 100 133" className={full}>
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={r2(12 + p[i] * 76)} cy={r2(p[i + 16] * 124)} r={r2(0.35 + p[i + 32] * 0.55)} fill="#fff" opacity="0.8" style={{ animation: `gem-fall ${r2(8 + p[i] * 6)}s linear -${r2(p[i + 16] * 12)}s infinite` }} />
      ))}
    </svg>
  );
}

function Ember() {
  const p = spread(29, 90);
  return (
    <>
      <div className={full} style={{ background: "linear-gradient(0deg, rgb(255 120 40 / 0.28), transparent 34%)", animation: "gem-breathe 2.6s ease-in-out infinite" }} />
      <svg viewBox="0 0 100 133" className={full}>
        {Array.from({ length: 26 }, (_, i) => (
          <circle key={i} cx={r2(14 + p[i] * 72)} cy={r2(80 + p[i + 30] * 40)} r={r2(0.3 + p[i + 60] * 0.5)} fill={p[i + 60] > 0.7 ? "#ffe0a6" : "#ff9a4d"} style={{ animation: `gem-rise ${r2(3 + p[i + 60] * 3.4)}s ease-out -${r2(p[i + 30] * 6)}s infinite` }} />
        ))}
      </svg>
    </>
  );
}

const SPARK = "M0-1C.12-.2.2-.12 1 0 .2.12.12.2 0 1-.12.2-.2.12-1 0-.2-.12-.12-.2 0-1Z";

/** Sparks along the band of dust, from bottom left to top right. */
function Stardust() {
  const p = spread(47, 160);
  return (
    <svg viewBox="0 0 100 133" className={full}>
      {Array.from({ length: 32 }, (_, i) => {
        const x = 14 + p[i] * 72;
        const y = Math.min(122, Math.max(14, 118 - ((x - 14) / 72) * 96 + (p[i + 40] - 0.5) * 34));
        return (
          <g key={i} transform={`translate(${r2(x)} ${r2(y)}) scale(${r2(0.7 + p[i + 80] * p[i + 80] * 2.6)})`}>
            <path d={SPARK} fill="#fff" className="gem-origin" style={{ animation: `gem-twinkle ${r2(2 + p[i + 120] * 3)}s ease-in-out -${r2(p[i] * 5)}s infinite` }} />
          </g>
        );
      })}
    </svg>
  );
}

function Floodlight() {
  return (
    <svg viewBox="0 0 100 133" className={`${full} mix-blend-screen`}>
      <defs>
        <linearGradient id="gem-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="1" stopColor="#dfe9ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g style={{ transformOrigin: "36px 15px", animation: "gem-sway-a 9s ease-in-out infinite" }}>
        <path d="M35 15h2l9 100H26Z" fill="url(#gem-beam)" />
      </g>
      <g style={{ transformOrigin: "64px 15px", animation: "gem-sway-b 11s ease-in-out infinite" }}>
        <path d="M63 15h2l9 100H54Z" fill="url(#gem-beam)" />
      </g>
    </svg>
  );
}

function Aurora() {
  const bands = [
    { d: "M-10 40C14 14 34 58 58 34S96 28 114 44", c: "#74dfae", w: 18, a: "gem-drift-a 9s" },
    { d: "M-10 26C20 8 40 40 66 18S100 14 114 26", c: "#9b83e6", w: 14, a: "gem-drift-b 11s" },
    { d: "M-10 118C20 98 46 130 70 108S100 104 114 114", c: "#74dfae", w: 14, a: "gem-drift-a 12s" },
  ];
  return (
    <svg viewBox="0 0 100 133" className={`${full} mix-blend-screen`} style={{ filter: "blur(3cqw)" }}>
      {bands.map((b) => (
        <path key={b.d} d={b.d} fill="none" stroke={b.c} strokeWidth={b.w} opacity="0.34" style={{ transformOrigin: "50px 40px", animation: `${b.a} ease-in-out infinite` }} />
      ))}
    </svg>
  );
}

const MOTION: Record<string, () => ReactNode> = { frost: Frost, ember: Ember, stardust: Stardust, floodlight: Floodlight, aurora: Aurora };
