import type { EditionLook } from "@/lib/gems/catalog";
import { spread } from "./CardEffect";
import "./gems.css";

/** Fills the square behind a footballer's shirt. The parent clips it and needs `relative`. */
export function EditionArt({ look, still = false }: { look: EditionLook; still?: boolean }) {
  const [a, b] = look.tones;
  return (
    <span aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${still ? "gem-still" : ""}`} style={{ background: `linear-gradient(150deg, ${b}, #101114 85%)`, boxShadow: `inset 0 0 0 1.5px ${a}` }}>
      {look.style === "foil" && (
        <span className="absolute inset-0" style={{ background: `repeating-linear-gradient(115deg, ${a}66 0 7%, transparent 7% 15%, ${a}30 15% 19%, transparent 19% 27%)` }} />
      )}
      {look.style === "beam" && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <g className="gem-spin" style={{ animationDuration: "26s" }}>
            {Array.from({ length: 10 }, (_, i) => (
              <path key={i} d="M50 50L42-40H58Z" fill={a} opacity={i % 2 ? 0.28 : 0.55} transform={`rotate(${i * 36} 50 50)`} />
            ))}
          </g>
        </svg>
      )}
      {look.style === "storm" && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <g className="gem-spin" style={{ animationDuration: "14s" }}>
            {[46, 37, 28].map((r, i) => (
              <circle key={r} cx="50" cy="50" r={r} fill="none" stroke={i === 1 ? "#fff" : a} strokeWidth={5 - i} strokeDasharray={`${r * 1.7} ${r * 0.9}`} strokeLinecap="round" opacity={0.75 - i * 0.12} />
            ))}
          </g>
          {spread(71, 24).slice(0, 12).map((v, i, all) => (
            <circle key={i} cx={Math.round(6 + v * 88)} cy={Math.round(6 + all[(i * 5 + 2) % 12] * 88)} r="1.6" fill="#fff" className="gem-origin" style={{ opacity: 0.85, animation: `gem-twinkle ${(1.6 + v * 2).toFixed(2)}s ease-in-out -${(v * 3).toFixed(2)}s infinite` }} />
          ))}
        </svg>
      )}
      <span className="gem-sheen" />
    </span>
  );
}
