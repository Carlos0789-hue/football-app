import type { ReactNode } from "react";
import "./gems.css";

const ring = { fill: "none", stroke: "#fff" } as const;

const FRAMES: Record<string, () => ReactNode> = {
  stitch: () => (
    <>
      <circle cx="50" cy="50" r="46" {...ring} strokeWidth="6" stroke="#c9b79c" />
      <circle cx="50" cy="50" r="46" {...ring} stroke="#2a2420" strokeWidth="2" strokeDasharray="6 4.32" strokeLinecap="round" />
    </>
  ),
  kickoff: () => (
    <>
      <circle cx="50" cy="50" r="45" {...ring} strokeWidth="2.6" />
      <path d="M0 50h9M91 50h9" stroke="#fff" strokeWidth="2.6" />
      <g className="gem-spin">
        <circle cx="50" cy="5" r="7" fill="#fff" stroke="#0b0b0c" strokeWidth="2.4" />
        <path d="M50 2l2.9 2.1-1.1 3.4h-3.6l-1.1-3.4z" fill="#0b0b0c" />
      </g>
    </>
  ),
  double: () => (
    <>
      <circle cx="50" cy="50" r="47.5" {...ring} strokeWidth="3.4" strokeDasharray="112 37.2" strokeLinecap="round" className="gem-spin" />
      <circle cx="50" cy="50" r="41.5" {...ring} stroke="#8fb7e6" strokeWidth="3.4" strokeDasharray="98 32.4" strokeLinecap="round" className="gem-spin-back" />
    </>
  ),
  laces: () => (
    <>
      <circle cx="50" cy="50" r="45.5" {...ring} stroke="#3a4a5c" strokeWidth="8" />
      {Array.from({ length: 18 }, (_, i) => (
        <path key={i} d="M43 1l14 8M57 1l-14 8" stroke="#f1efe8" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${i * 20} 50 50)`} />
      ))}
    </>
  ),
  armband: () => (
    <>
      <circle cx="50" cy="50" r="45.5" {...ring} stroke="#f1efe8" strokeWidth="8" />
      <circle cx="50" cy="50" r="45.5" {...ring} stroke="#c9423d" strokeWidth="8" strokeDasharray="11.91 11.91" />
      <circle cx="50" cy="50" r="50" {...ring} stroke="#0b0b0c" strokeWidth="1" opacity="0.5" />
    </>
  ),
  prism: () => {
    const tones = ["#bfe3f5", "#7fa8e0", "#c7b3f2", "#f3d5ea", "#9ed9cf", "#eef4fb"];
    const at = (r: number, deg: number) => `${(50 + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)} ${(50 + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;
    return (
      <g className="gem-spin" style={{ animationDuration: "24s" }}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = i * 30;
          return (
            <g key={i}>
              <path d={`M${at(41, a)}L${at(50, a + 15)}L${at(41, a + 30)}Z`} fill={tones[i % 6]} />
              <path d={`M${at(41, a + 30)}L${at(50, a + 15)}L${at(50, a + 45)}Z`} fill={tones[(i + 3) % 6]} opacity="0.75" />
            </g>
          );
        })}
      </g>
    );
  },
};

/** Goes round any round picture. The ring lies outside, so the picture keeps its size. */
export function Frame({ frame, still = false, children }: { frame: string | null | undefined; still?: boolean; children: ReactNode }) {
  const art = frame ? FRAMES[frame] : undefined;
  if (!art) return <>{children}</>;
  return (
    <span className="relative inline-grid shrink-0">
      {children}
      <svg viewBox="0 0 100 100" aria-hidden className={`pointer-events-none absolute -inset-[7%] h-[114%] w-[114%] overflow-visible ${still ? "gem-still" : ""}`}>
        {art()}
      </svg>
    </span>
  );
}
