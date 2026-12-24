import type { ReactNode } from "react";
import type { TrophyId } from "@/lib/trophies/catalog";

/**
 * Trophies drawn for Futero, each standing on the bottom edge of a 100 × 120
 * box. A shape is filled with a gradient that runs across it, dark at both
 * edges with one highlight, so it reads as turned metal. A trophy that hasn't
 * been won uses the same shapes in unlit grey.
 */
const TONES = {
  won: {
    metal: ["#4d3510", "#a67a34", "#f6e4b4", "#d9b26a", "#9a7030", "#442e0d"],
    flat: ["#f0d79c", "#a87c36"],
    ball: ["#fdf0cc", "#d9b26a", "#5c4015"],
    base: ["#0e0e10", "#3a3a40", "#0c0c0e"],
    line: "#5c4015",
    shine: "#fdf0cc",
    glass: ["#ffffff", "#a9aeb8", "#3c4048"],
    glint: "rgb(255 255 255 / 0.35)",
  },
  locked: {
    metal: ["#232325", "#2f2f33", "#404045", "#37373b", "#2c2c2f", "#222224"],
    flat: ["#404045", "#2d2d31"],
    ball: ["#45454a", "#363639", "#232325"],
    base: ["#1a1a1d", "#29292d", "#19191b"],
    line: "#1d1d1f",
    shine: "#4a4a4f",
    glass: ["#45454a", "#363639", "#232325"],
    glint: "rgb(255 255 255 / 0.04)",
  },
} as const;
type Tone = keyof typeof TONES;

/** The gradients every trophy on the page shares. Render once per page. */
export function TrophyDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        {(Object.keys(TONES) as Tone[]).map((tone) => {
          const t = TONES[tone];
          return (
            <g key={tone}>
              <linearGradient id={`${tone}-metal`}>
                {[0, 0.18, 0.36, 0.55, 0.82, 1].map((o, i) => <stop key={o} offset={o} stopColor={t.metal[i]} />)}
              </linearGradient>
              <linearGradient id={`${tone}-flat`} x1="0" y1="0" x2="0.5" y2="1">
                <stop offset="0" stopColor={t.flat[0]} />
                <stop offset="1" stopColor={t.flat[1]} />
              </linearGradient>
              <linearGradient id={`${tone}-base`}>
                {t.base.map((c, i) => <stop key={c} offset={[0, 0.35, 1][i]} stopColor={c} />)}
              </linearGradient>
              {(["ball", "glass"] as const).map((k) => (
                <radialGradient key={k} id={`${tone}-${k}`} cx="0.36" cy="0.3" r="0.75">
                  {t[k].map((c, i) => <stop key={c} offset={[0, 0.45, 1][i]} stopColor={c} />)}
                </radialGradient>
              ))}
            </g>
          );
        })}
      </defs>
    </svg>
  );
}

interface Paint {
  metal: string;
  flat: string;
  ball: string;
  glass: string;
  base: string;
  line: string;
  shine: string;
  glint: string;
}

/** Black stone plinth with a metal plate. */
function Plinth({ p, w = 44 }: { p: Paint; w?: number }) {
  const x = 50 - w / 2;
  return (
    <>
      <rect x={x} y="104" width={w} height="16" rx="1.5" fill={p.base} />
      <rect x={x + 3} y="100" width={w - 6} height="4.5" rx="1" fill={p.metal} />
      <rect x="41" y="109" width="18" height="6" rx="0.8" fill={p.flat} />
    </>
  );
}

/** A rendered trophy among the drawn ones. */
function Rendered({ name, p }: { name: "public" | "clan"; p: Paint }) {
  const won = p.line === TONES.won.line;
  return <image href={`/cups/trophy-${name}.webp`} x="-2" y="0" width="104" height="121" style={won ? undefined : { filter: "grayscale(1) brightness(0.42)" }} />;
}

const ink = (p: Paint, width = 1.4) => ({ fill: "none", stroke: p.line, strokeWidth: width, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });
const handle = (p: Paint, width = 4) => ({ fill: "none", stroke: p.flat, strokeWidth: width, strokeLinecap: "round" as const });

function star(cx: number, cy: number, r: number): string {
  return `M${Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.42 : r;
    return `${(cx + d * Math.cos(a)).toFixed(2)} ${(cy + d * Math.sin(a)).toFixed(2)}`;
  }).join("L")}Z`;
}

/** One side of a laurel wreath: leaves along an arc. */
function laurel(side: 1 | -1, cx: number, cy: number, r: number) {
  return Array.from({ length: 7 }, (_, i) => {
    const a = (Math.PI / 2) - side * (0.35 + i * 0.36);
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    const turn = (-a * -180) / Math.PI + (side === 1 ? -65 : 65);
    return <ellipse key={`${side}${i}`} cx={x} cy={y} rx="6" ry="2.5" transform={`rotate(${turn.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})`} />;
  });
}

const ART: Record<TrophyId, (p: Paint) => ReactNode> = {
  // A ball resting in a small cup
  "opening-goal": (p) => (
    <>
      <circle cx="50" cy="47" r="23" fill={p.ball} />
      <path d="M50 37.5 59 44l-3.4 10.4H44.4L41 44zM50 37.5V25.5M59 44l12-3.6M55.6 54.4l7 9.6M44.4 54.4l-7 9.6M41 44l-12-3.6" {...ink(p, 1.6)} />
      <path d="M50 37.5 59 44l-3.4 10.4H44.4L41 44z" fill={p.line} />
      <path d="M27 61c4 13 13 17 23 17s19-4 23-17c-6 7-14 10-23 10s-17-3-23-10Z" fill={p.metal} />
      <path d="M46 77h8l2.5 24h-13z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A megaphone
  "bragging-rights": (p) => (
    <>
      <path d="M40 62h9l5 23h-9z" fill={p.flat} />
      <path d="M24 42c0-3 2-5 5-5h11v26H29c-3 0-5-2-5-5z" fill={p.metal} />
      <path d="M40 37 74 18v64L40 63z" fill={p.metal} />
      <path d="M40 37v26" {...ink(p, 1.4)} />
      <ellipse cx="74" cy="50" rx="6.5" ry="32" fill={p.flat} />
      <ellipse cx="74.8" cy="50" rx="4.2" ry="26" fill={p.line} opacity="0.65" />
      <path d="M44 84h12l3 17H41z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // Four tiers, one for each pick
  "perfect-combo": (p) => (
    <>
      <path d="M47 20h6l2 81H45z" fill={p.metal} />
      {[[84, 27], [66, 22], [48, 17], [30, 12]].map(([y, r]) => (
        <g key={y}>
          <path d={`M${50 - r} ${y}c2 8 ${r * 0.55} 11 ${r} 11s${r - 2}-3 ${r}-11z`} fill={p.metal} />
          <ellipse cx="50" cy={y} rx={r} ry={r * 0.16} fill={p.flat} />
          <ellipse cx="50" cy={y + 0.6} rx={r * 0.84} ry={r * 0.1} fill={p.line} opacity="0.55" />
        </g>
      ))}
      <circle cx="50" cy="20" r="6" fill={p.ball} />
      <Plinth p={p} w={48} />
    </>
  ),
  // A flame
  "on-fire": (p) => (
    <>
      <path d="M53 12c3 15 24 24 24 49 0 17-12 29-27 29S23 78 23 62c0-13 8-20 12-30 4 5 6 9 6 14 8-9 13-20 12-34Z" fill={p.metal} />
      <path d="M53 12c3 15 24 24 24 49 0 17-12 29-27 29 10-6 17-15 15-28-2-15-13-25-12-50Z" fill={p.line} opacity="0.28" />
      <path d="M51 48c1 9 11 14 11 26 0 9-5 16-12 16s-13-6-13-14c0-7 4-10 6-16 2 3 3 5 3 8 4-5 6-12 5-20Z" fill={p.flat} />
      <path d="M44 88h12l3 13H41z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A shield with a bolt through it
  "giant-killer": (p) => (
    <>
      <path d="M50 16c9 6 19 8 29 8 1 30-6 52-29 66C27 76 20 54 21 24c10 0 20-2 29-8Z" fill={p.metal} />
      <path d="M50 22c8 5 16 7 24 7.4 0 25-6 42-24 54-18-12-24-29-24-54 8-.4 16-2.4 24-7.4Z" fill={p.line} opacity="0.5" />
      <path d="M50 22c8 5 16 7 24 7.4 0 25-6 42-24 54-18-12-24-29-24-54 8-.4 16-2.4 24-7.4Z" fill="none" stroke={p.shine} strokeWidth="0.8" opacity="0.7" />
      <path d="M55 30 38 57h11l-4 20 18-28H52z" fill={p.flat} />
      <path d="M42 85h16l3 16H39z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A glass ball held by three claws
  "crystal-ball": (p) => (
    <>
      <circle cx="50" cy="45" r="28" fill={p.glass} />
      <ellipse cx="40" cy="31" rx="9" ry="5" transform="rotate(-35 40 31)" fill={p.glint} />
      <path d="M41 39l5-4v20M50 42.5v.2M50 50v.2M55 39c1-5 9-5 9 0 0 5-9 9-9 16h9.5" {...ink(p, 3)} />
      <path d="M22 58c3 14 14 21 28 21s25-7 28-21l4 2c-3 18-16 25-32 25s-29-7-32-25z" fill={p.metal} />
      <path d="M47.5 66h5l1 14h-7z" fill={p.flat} />
      <path d="M44 84h12l5 17H39z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A tall lidded urn, split like two halves of a city
  "derby-boss": (p) => (
    <>
      <path d="M33 45c-15-2-18 20 3 25M67 45c15-2 18 20-3 25" {...handle(p, 3.6)} />
      <path d="M33 34h34c2 24-4 42-13 48h-8c-9-6-15-24-13-48Z" fill={p.metal} />
      <path d="M50 34h17c2 24-4 42-13 48h-4z" fill={p.line} opacity="0.55" />
      <path d="M31 30h38v5H31z" fill={p.flat} />
      <path d="M34 30c2-8 9-10 16-10s14 2 16 10z" fill={p.metal} />
      <circle cx="50" cy="15" r="5" fill={p.ball} />
      <path d="M45 82h10l1 8 4 11H40l4-11z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A wide two-handled cup
  "big-stage": (p) => (
    <>
      <path d="M25 33C4 28 6 62 33 62M75 33c21-5 19 29-8 29" {...handle(p, 4.4)} />
      <path d="M21 26h58c1 26-10 47-24 50H45C31 73 20 52 21 26Z" fill={p.metal} />
      <ellipse cx="50" cy="26" rx="29" ry="5" fill={p.flat} />
      <ellipse cx="50" cy="26.8" rx="25" ry="3.5" fill={p.line} opacity="0.65" />
      <path d={star(50, 48, 11)} fill={p.line} opacity="0.75" />
      <path d="M45 76h10v5c0 8 4 14 9 20H36c5-6 9-12 9-20z" fill={p.metal} />
      <rect x="42" y="79" width="16" height="4" rx="2" fill={p.flat} />
      <Plinth p={p} w={50} />
    </>
  ),
  // A goal nobody scored in
  "clean-sheet": (p) => (
    <>
      <path d="M22 40 30 48v43M78 40l-8 8v43M30 48h40" {...handle(p, 1.4)} opacity="0.7" />
      <path d="M20 44h60M20 54h60M20 64h60M20 74h60M20 84h60M28 36v56M36 36v56M44 36v56M52 36v56M60 36v56M68 36v56" fill="none" stroke={p.shine} strokeWidth="0.7" opacity="0.5" />
      <path d="M17 97V35.5A3.5 3.5 0 0 1 20.5 32h59a3.5 3.5 0 0 1 3.5 3.5V97h-6V38H23v59z" fill={p.metal} />
      <path d={star(50, 27, 8.5)} fill={p.flat} />
      <rect x="12" y="94" width="76" height="7" rx="1.5" fill={p.metal} />
      <Plinth p={p} w={66} />
    </>
  ),
  // A globe in its ring
  "grand-tour": (p) => (
    <>
      <circle cx="50" cy="46" r="25" fill={p.ball} />
      <path d="M50 21c-15 13-15 37 0 50M50 21c15 13 15 37 0 50M50 21v50M25 46h50M29 33h42M29 59h42" {...ink(p, 1.2)} />
      <path d="M71 18A35 35 0 1 1 29 74" {...handle(p, 3.6)} />
      <path d="M66 24l8-10M34 68l-8 10" {...handle(p, 2.4)} />
      <path d="M45 79h10l1 8 5 14H39l5-14z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // Four weeks, each higher than the last
  "in-form": (p) => (
    <>
      {[[19, 70], [35.5, 55], [52, 40], [68.5, 25]].map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="12.5" height={101 - y} fill={p.metal} />
          <path d={`M${x} ${y}l3-4h12.5l-3 4z`} fill={p.flat} />
        </g>
      ))}
      <circle cx="76" cy="14" r="6.5" fill={p.ball} />
      <Plinth p={p} w={72} />
    </>
  ),
  // An engraved salver on a stand
  century: (p) => (
    <>
      <circle cx="50" cy="49" r="37" fill={p.metal} />
      <circle cx="50" cy="49" r="37" fill="none" stroke={p.shine} strokeWidth="0.8" opacity="0.6" />
      <circle cx="50" cy="49" r="28" fill={p.flat} />
      <circle cx="50" cy="49" r="28" {...ink(p, 1)} />
      {Array.from({ length: 20 }, (_, i) => {
        const a = (i * Math.PI) / 10;
        return <circle key={i} cx={(50 + 32.5 * Math.cos(a)).toFixed(2)} cy={(49 + 32.5 * Math.sin(a)).toFixed(2)} r="1.3" fill={p.line} />;
      })}
      <text x="50" y="56.5" textAnchor="middle" fontSize="21" fontWeight="800" letterSpacing="-0.5" fill={p.line} style={{ fontFamily: "var(--font-archivo)" }}>
        100
      </text>
      <path d="M30 84l8 17h24l8-17-6-3-7 12H43l-7-12z" fill={p.metal} />
      <Plinth p={p} w={48} />
    </>
  ),
  // Three steps with a star on top
  "season-podium": (p) => (
    <>
      <path d="M38 54h24v47H38z" fill={p.metal} />
      <path d="M18 70h20v31H18zM62 78h20v23H62z" fill={p.metal} />
      <path d="M38 54l3-4h24l-3 4zM18 70l3-4h17v4zM62 78v-4h23l-3 4z" fill={p.flat} />
      <path d={star(50.5, 36, 18)} fill={p.flat} />
      <path d={star(50.5, 36, 18)} {...ink(p, 0.8)} />
      <Plinth p={p} w={72} />
    </>
  ),
  // The big one: a tall cup inside a laurel wreath
  "season-champion": (p) => (
    <>
      <g fill={p.flat}>
        {laurel(1, 50, 50, 37)}
        {laurel(-1, 50, 50, 37)}
      </g>
      <path d="M31 24h38c1 22-6 41-15 46h-8c-9-5-16-24-15-46Z" fill={p.metal} />
      <ellipse cx="50" cy="24" rx="19" ry="3.6" fill={p.flat} />
      <path d="M33 23c2-8 9-10 17-10s15 2 17 10z" fill={p.metal} />
      <path d={star(50, 9.5, 7)} fill={p.flat} />
      <path d="M46 37l5-3.5V56" {...ink(p, 3.6)} />
      <path d="M46 70h8v10c0 9 4 15 8 21H38c4-6 8-12 8-21z" fill={p.metal} />
      <rect x="42" y="76" width="16" height="4" rx="2" fill={p.flat} />
      <Plinth p={p} w={52} />
    </>
  ),
  // The two cups are renders, see public/cups. Unwon ones are only a dark shape.
  "public-cup": (p) => <Rendered name="public" p={p} />,
  "clan-cup": (p) => <Rendered name="clan" p={p} />,
  // A crown
  "clan-crown": (p) => (
    <>
      <path d="M22 39 33 56 50 28l17 28 11-17-6 42H28z" fill={p.metal} />
      <path d="M50 28 67 56 78 39l-6 42H50z" fill={p.line} opacity="0.18" />
      <ellipse cx="50" cy="81" rx="22" ry="4" fill={p.flat} />
      <rect x="28" y="73" width="44" height="8" fill={p.metal} />
      <path d="M28 73h44" {...ink(p, 1)} />
      {[[22, 37], [50, 25], [78, 37]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.2" fill={p.ball} />)}
      {[37, 50, 63].map((x) => <path key={x} d={`M${x} 74.6l2.4 2.6-2.4 2.6-2.4-2.6z`} fill={p.line} />)}
      <path d="M43 85h14l3 16H40z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // Three balls on one cup
  "hat-trick": (p) => (
    <>
      {[[50, 28], [35, 53], [65, 53]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="14.5" fill={p.ball} />
          <path d={`M${x} ${y - 6}l5.7 4.1-2.2 6.8h-7l-2.2-6.8z`} fill={p.line} />
          <path d={`M${x} ${y - 6}v-8M${x + 5.7} ${y - 1.9}l7.6-2.5M${x + 3.5} ${y + 4.9}l4.7 6.5M${x - 3.5} ${y + 4.9}l-4.7 6.5M${x - 5.7} ${y - 1.9}l-7.6-2.5`} {...ink(p, 1.1)} />
        </g>
      ))}
      <path d="M17 61c4 13 18 20 33 20s29-7 33-20c-8 6-19 8.5-33 8.5S25 67 17 61Z" fill={p.metal} />
      <path d="M45 79h10l2.5 22h-15z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A calendar with every day ticked off
  "ever-present": (p) => (
    <>
      <rect x="22" y="26" width="56" height="58" rx="5" fill={p.metal} />
      <path d="M27 42h46v34a3 3 0 0 1-3 3H30a3 3 0 0 1-3-3z" fill={p.line} opacity="0.5" />
      <path d="M36 20v12M64 20v12" {...handle(p, 4.5)} />
      <path d="m38 60 9 9 16-18" fill="none" stroke={p.flat} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43 84h14l3 17H40z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A referee's whistle
  taskmaster: (p) => (
    <>
      <circle cx="40" cy="26" r="6.5" {...handle(p, 3)} />
      <path d="M40 33h43v14H64a24 24 0 1 1-24-14Z" fill={p.metal} />
      <path d="M83 33v14" {...ink(p, 1.4)} />
      <path d="M54 33h11v7H54z" fill={p.line} />
      <circle cx="41" cy="57" r="13" fill={p.line} opacity="0.55" />
      <circle cx="41" cy="60" r="7.5" fill={p.ball} />
      <path d="M36 80h16l8 21H40z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // A golden team shirt
  "season-team": (p) => (
    <>
      <path d="M37 18 17 28l-3 23 13 3 3-10v42h40V44l3 10 13-3-3-23-20-10c-4 7-22 7-26 0Z" fill={p.metal} />
      <path d="M37 18c4 7 22 7 26 0l4 2c-6 11-28 11-34 0z" fill={p.flat} />
      <path d="M30 44V32M70 44V32M14.5 47l13 3M85.5 47l-13 3" {...ink(p, 1.2)} />
      <path d="M41 46l5-4v26M54 46l5-4v26" {...ink(p, 3.6)} />
      <path d="M44 86h12l3 15H41z" fill={p.metal} />
      <Plinth p={p} />
    </>
  ),
  // Three pillars holding up one ball
  "season-friends": (p) => (
    <>
      <path d="M24 101c10-14 16-28 18-46l6 3c0 18-6 32-14 43zM76 101C66 87 60 73 58 55l-6 3c0 18 6 32 14 43z" fill={p.metal} />
      <path d="M46.5 56h7l2 45h-11z" fill={p.flat} />
      <circle cx="50" cy="37" r="21" fill={p.ball} />
      <path d="M39 31.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M53 31.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M37 45c0-9 12-9 12 0M51 45c0-9 12-9 12 0" {...ink(p, 1.8)} />
      <Plinth p={p} w={60} />
    </>
  ),
};

export function TrophyArt({ id, won, className }: { id: TrophyId; won: boolean; className?: string }) {
  const tone: Tone = won ? "won" : "locked";
  const url = (k: string) => `url(#${tone}-${k})`;
  return (
    <svg viewBox="0 0 100 120" className={className} aria-hidden>
      {ART[id]({ metal: url("metal"), flat: url("flat"), ball: url("ball"), glass: url("glass"), base: url("base"), line: TONES[tone].line, shine: TONES[tone].shine, glint: TONES[tone].glint })}
    </svg>
  );
}
