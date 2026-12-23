import type { ReactNode } from "react";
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

/** The outside of the card's frame. */
const OUTLINE = "polygon(21.5% 4.6%, 95.6% 4.6%, 95.6% 80.4%, 77.6% 96.6%, 4.4% 96.6%, 4.4% 19.6%)";

/**
 * Lies over any player card and never changes the card itself. Everything is
 * drawn on a 100 by 140 grid that stretches with the card.
 */
export function CardEffect({ effect, serial, still = false, children }: { effect: string | null | undefined; serial?: number | null; still?: boolean; children: ReactNode }) {
  const Art = effect ? EFFECTS[effect] : undefined;
  return (
    <div className="@container relative w-full">
      {children}
      {Art && (
        <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${still ? "gem-still" : ""}`} style={{ clipPath: OUTLINE }}>
          <Art />
          {serial != null && (
            <span className="tabular absolute top-[52cqw] right-[7.6cqw] text-[3.8cqw] leading-none font-semibold tracking-[0.12em] text-white/85 [writing-mode:vertical-rl]">No. {serial}</span>
          )}
        </div>
      )}
    </div>
  );
}

const full = "absolute inset-0 h-full w-full";

/** Ice crystals: a stem with side branches that get shorter towards the tip. */
function crystal(x: number, y: number, angle: number, length: number, depth: number): string {
  const ex = x + Math.cos(angle) * length;
  const ey = y + Math.sin(angle) * length;
  let d = `M${r2(x)} ${r2(y)}L${r2(ex)} ${r2(ey)}`;
  if (depth === 0) return d;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const side = length * 0.42 * (1 - t * 0.7);
    const px = x + (ex - x) * t;
    const py = y + (ey - y) * t;
    d += crystal(px, py, angle + 1.02, side, depth - 1) + crystal(px, py, angle - 1.02, side, depth - 1);
  }
  return d;
}
const ICE = [
  [4, 28, 0.35, 34], [6, 26, -0.55, 32], [22, 6, 0.25, 34], [23, 6, 1.0, 26], [4, 52, 0.15, 17], [58, 6, 1.35, 15],
  [96, 112, 3.5, 34], [95, 113, 2.65, 27], [78, 134, 4.0, 30], [77, 135, 3.4, 34], [96, 86, 3.25, 17], [40, 135, 4.5, 14],
].map(([x, y, a, l]) => crystal(x, y, a, l, 2)).join("");

function Frost() {
  const p = spread(11, 48);
  return (
    <>
      <div className={full} style={{ background: "radial-gradient(70% 42% at 8% 12%, rgb(190 224 250 / 0.5), transparent), radial-gradient(70% 42% at 92% 92%, rgb(190 224 250 / 0.5), transparent)" }} />
      <svg viewBox="0 0 100 140" preserveAspectRatio="none" className={full}>
        <path d={ICE} fill="none" stroke="#e8f5ff" strokeWidth="0.42" strokeLinecap="round" style={{ animation: "gem-breathe 4s ease-in-out infinite" }} />
        {Array.from({ length: 16 }, (_, i) => (
          <circle key={i} cx={r2(8 + p[i] * 84)} cy={r2(p[i + 16] * 130)} r={r2(0.4 + p[i + 32] * 0.7)} fill="#fff" opacity="0.85" style={{ animation: `gem-fall ${r2(7 + p[i] * 6)}s linear -${r2(p[i + 16] * 12)}s infinite` }} />
        ))}
      </svg>
      <span className="gem-sheen" />
    </>
  );
}

function Ember() {
  const p = spread(29, 150);
  return (
    <>
      <div className={full} style={{ background: "linear-gradient(0deg, rgb(214 78 26 / 0.62), rgb(214 78 26 / 0.18) 26%, transparent 46%), linear-gradient(270deg, rgb(230 110 40 / 0.3), transparent 14%), linear-gradient(90deg, rgb(230 110 40 / 0.3), transparent 14%)", animation: "gem-breathe 2.6s ease-in-out infinite" }} />
      <svg viewBox="0 0 100 140" preserveAspectRatio="none" className={full}>
        {Array.from({ length: 50 }, (_, i) => {
          const near = p[i + 100] > 0.7;
          return (
            <ellipse key={i} cx={r2(6 + p[i] * 88)} cy={r2(62 + p[i + 50] * 74)} rx={near ? 1.1 : 0.6} ry={near ? 1.8 : 1} fill={near ? "#ffe0a6" : "#ff9a4d"} style={{ animation: `gem-rise ${r2(2.6 + p[i + 100] * 3.2)}s ease-out -${r2(p[i + 50] * 6)}s infinite` }} />
          );
        })}
      </svg>
    </>
  );
}

const SPARK = "M0-1C.12-.2.2-.12 1 0 .2.12.12.2 0 1-.12.2-.2.12-1 0-.2-.12-.12-.2 0-1Z";

function Stardust() {
  const p = spread(47, 480);
  return (
    <>
      <div className={full} style={{ background: "linear-gradient(135deg, rgb(225 230 240 / 0.34), transparent 38%, transparent 62%, rgb(225 230 240 / 0.34))" }} />
      <svg viewBox="0 0 100 140" preserveAspectRatio="none" className={full}>
        {Array.from({ length: 120 }, (_, i) => {
          // Denser along the diagonal edges, thin over the shirt.
          const x = 5 + p[i] * 90;
          const y = 7 + p[i + 120] * 126;
          const edge = Math.abs(x / 100 + y / 140 - 1);
          const size = 0.5 + p[i + 240] * p[i + 240] * (edge > 0.36 ? 4.6 : 1.3);
          return (
            <g key={i} transform={`translate(${r2(x)} ${r2(y)})`}>
              <path d={SPARK} transform={`scale(${r2(size)})`} fill="#fff" className="gem-origin" style={{ animation: `gem-twinkle ${r2(1.8 + p[i + 360] * 3)}s ease-in-out -${r2(p[i] * 5)}s infinite`, opacity: 0.85 }} />
            </g>
          );
        })}
      </svg>
      <span className="gem-sheen" />
    </>
  );
}

function Floodlight() {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="none" className={`${full} mix-blend-screen`}>
      <defs>
        <linearGradient id="gem-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.72" />
          <stop offset="1" stopColor="#dfe9ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g style={{ transformOrigin: "24px 4px", animation: "gem-sway-a 7s ease-in-out infinite" }}>
        <path d="M22 2h4l34 134H20Z" fill="url(#gem-beam)" />
      </g>
      <g style={{ transformOrigin: "92px 4px", animation: "gem-sway-b 9s ease-in-out infinite" }}>
        <path d="M90 2h4l4 134H48Z" fill="url(#gem-beam)" />
      </g>
      {[24, 92].map((x) => (
        <circle key={x} cx={x} cy="6" r="3.2" fill="#fff" opacity="0.9" />
      ))}
    </svg>
  );
}

function Aurora() {
  const bands = [
    { d: "M-10 34C14 8 34 58 58 30S96 22 114 40", c: "#74dfae", w: 26, a: "gem-drift-a 9s" },
    { d: "M-10 56C16 34 38 78 62 50S98 46 114 64", c: "#58b9d8", w: 18, a: "gem-drift-b 11s" },
    { d: "M-10 18C20 0 40 36 66 12S100 8 114 20", c: "#9b83e6", w: 20, a: "gem-drift-b 8s" },
    { d: "M-10 128C20 108 46 142 70 120S100 116 114 126", c: "#74dfae", w: 16, a: "gem-drift-a 12s" },
  ];
  return (
    <>
      <svg viewBox="0 0 100 140" preserveAspectRatio="none" className={`${full} mix-blend-screen`} style={{ filter: "blur(2.4cqw)", maskImage: "linear-gradient(#000 22%, rgb(0 0 0 / 0.25) 42%, rgb(0 0 0 / 0.25) 70%, #000 88%)" }}>
        {bands.map((b, i) => (
          <path key={i} d={b.d} fill="none" stroke={b.c} strokeWidth={b.w} opacity="0.6" style={{ transformOrigin: "50px 40px", animation: `${b.a} ease-in-out infinite` }} />
        ))}
      </svg>
      <svg viewBox="0 0 100 140" preserveAspectRatio="none" className={full}>
        {spread(5, 60).slice(0, 26).map((v, i, all) => (
          <circle key={i} cx={r2(6 + v * 88)} cy={r2(6 + all[(i * 7 + 3) % 26] * 74)} r="0.5" fill="#fff" className="gem-origin" style={{ opacity: 0.8, animation: `gem-twinkle ${r2(2 + v * 3)}s ease-in-out -${r2(v * 4)}s infinite` }} />
        ))}
      </svg>
    </>
  );
}

const EFFECTS: Record<string, () => ReactNode> = { frost: Frost, ember: Ember, stardust: Stardust, floodlight: Floodlight, aurora: Aurora };
