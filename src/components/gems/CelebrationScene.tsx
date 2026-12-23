import type { ReactNode } from "react";
import { spread } from "./CardEffect";
import "./gems.css";

const r1 = (n: number) => Math.round(n * 10) / 10;

interface Scene {
  headline: string;
  background: string;
  /** Drawn on a 390 by 700 grid; the middle third stays free for the words. */
  art: (winner: string) => ReactNode;
}

function Tape({ from = 0 }: { from?: number }) {
  const p = spread(83, 320);
  const colours = ["#ffffff", "#d8dde6", "#8fb7e6", "#ffffff", "#e58a6b"];
  return Array.from({ length: from ? 34 : 80 }, (_, i) => {
    const long = p[i + 160] > 0.55;
    const x = r1(p[i] * 390);
    const y = r1(from + p[i + 80] * (700 - from));
    return (
      <g key={i} transform={`translate(${x} ${y})`}>
        <rect
          x="-3"
          y={long ? -16 : -5}
          width={long ? 5 : 8}
          height={long ? 32 : 10}
          rx="1"
          fill={colours[i % 5]}
          opacity={y > 230 && y < 460 ? 0.3 : 0.92}
          transform={`rotate(${Math.round(p[i + 240] * 180)})`}
          style={{ "--turn": `${Math.round(p[i + 240] * 180)}deg`, animation: `win-tape ${r1(1.8 + p[i] * 1.8)}s cubic-bezier(.3,.5,.5,1) ${r1(p[i + 160] * 0.8)}s backwards`, transformBox: "fill-box", transformOrigin: "center" } as React.CSSProperties}
        />
      </g>
    );
  });
}

function RedCard() {
  return (
    <>
      <path d="M0 700V560Q195 470 390 560V700Z" fill="#0d0708" opacity="0.6" />
      <g style={{ animation: "win-card 900ms cubic-bezier(.3,.9,.4,1) 250ms backwards", transformOrigin: "195px 230px" }}>
        <g transform="rotate(8 195 150)">
          <rect x="133" y="52" width="124" height="172" rx="10" fill="#e5383f" />
          <path d="M133 62a10 10 0 0 1 10-10h104a10 10 0 0 1 10 10v26L133 170Z" fill="#fff" opacity="0.13" />
        </g>
      </g>
    </>
  );
}

function Lights() {
  return (
    <>
      {[80, 310].map((x, side) => (
        <g key={x}>
          <path d={`M${x - 3} 130h6l6 480h-18Z`} fill="#23262d" />
          <rect x={x - 48} y="42" width="96" height="92" rx="6" fill="#1b1e24" stroke="#2f333c" strokeWidth="2" />
          {Array.from({ length: 9 }, (_, i) => {
            const cx = x - 30 + (i % 3) * 30;
            const cy = 60 + Math.floor(i / 3) * 28;
            const off = 0.5 + ((i * 5 + side * 4) % 9) * 0.22;
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r="10" fill="#2c3038" />
                <g opacity="0" style={{ animation: `win-off ${off}s linear` }}>
                  <circle cx={cx} cy={cy} r="26" fill="#fff" opacity="0.16" />
                  <circle cx={cx} cy={cy} r="10" fill="#fff" />
                </g>
              </g>
            );
          })}
        </g>
      ))}
      <path d="M0 610H390V700H0Z" fill="#0c0e11" />
      <g transform="translate(195 150)">
        <path d="M14-34A36 36 0 1 0 34 14 29 29 0 0 1 14-34Z" fill="#e8e6dc" className="win-text" />
      </g>
    </>
  );
}

function TopCorner() {
  const net: string[] = [];
  for (let x = 44; x <= 390; x += 22) net.push(`M${x} 74V400`);
  for (let y = 74; y <= 400; y += 22) net.push(`M44 ${y}H390`);
  return (
    <>
      <path d="M0 400H390V700H0Z" fill="#1d3b2a" />
      <path d="M0 470H390V540H0ZM0 610H390V700H0Z" fill="#fff" opacity="0.03" />
      <g style={{ transformOrigin: "96px 126px", animation: "win-net 1.6s ease-out" }}>
        <path d={net.join("")} stroke="#fff" strokeWidth="1.3" opacity="0.26" fill="none" />
        <path d="M44 74L96 126M66 74L96 126M88 74L96 126M44 96L96 126M44 118L96 126M110 74L96 126M44 140L96 126M132 96L96 126M96 162L96 126" stroke="#fff" strokeWidth="1.3" opacity="0.42" />
      </g>
      <path d="M390 66H36V404" fill="none" stroke="#f4f4f2" strokeWidth="13" strokeLinejoin="round" />
      <g style={{ animation: "win-shot 620ms cubic-bezier(.2,.7,.4,1) 150ms backwards", transformOrigin: "96px 126px" }}>
        <circle cx="96" cy="126" r="25" fill="#fff" />
        <path d="M96 114l11.4 8.3-4.4 13.4H89l-4.4-13.4zM96 101v13M107.400 122.300l12.300-4M103 135.700l7.600 10.500M89 135.700l-7.600 10.500M84.600 122.300l-12.300-4" fill="#17181b" stroke="#17181b" strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="96" cy="126" r="25" fill="none" stroke="#17181b" strokeWidth="1.5" opacity="0.4" />
      </g>
    </>
  );
}

function Bus({ winner }: { winner: string }) {
  const fans = [66, 96, 126, 158, 190, 222, 252, 282, 312];
  const shirts = ["#e58a6b", "#fff", "#8fb7e6", "#f0d9a8", "#fff", "#a99be0", "#e58a6b", "#fff", "#9bd3a6"];
  return (
    <>
      <Tape from={440} />
      <g transform="translate(29 34) scale(0.85)">
      <path d="M-40 236V150h34v-34h42v60h28v-88h46v104h36V120h30v72h38V92h44v78h32v-44h60v110Z" fill="#fff" opacity="0.05" />
      <path d="M-40 232H440V262H-40Z" fill="#1b1d22" />
      <g style={{ animation: "win-bus 1.7s cubic-bezier(.2,.75,.3,1) 150ms backwards" }}>
        {fans.map((x, i) => (
          <g key={x} style={{ animation: `win-hop ${r1(0.5 + (i % 3) * 0.12)}s ease-in-out -${r1(i * 0.17)}s 9` }}>
            <path d={`M${x - 7} 120L${x - 12} ${i % 2 ? 97 : 101}M${x + 7} 120L${x + 12} ${i % 2 ? 101 : 96}`} stroke={shirts[i]} strokeWidth="5" strokeLinecap="round" />
            <circle cx={x} cy="106" r="7.500" fill={["#e3b08c", "#8a5a3c", "#f0c9a6", "#5e3b28"][i % 4]} />
            <path d={`M${x - 10} 140v-16q0-8 10-8t10 8v16Z`} fill={shirts[i]} />
          </g>
        ))}
        <path d="M34 128H346a12 12 0 0 1 12 12V226a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8V140a12 12 0 0 1 12-12Z" fill="#c9423d" />
        <path d="M22 134H358V146H22Z" fill="#a93330" />
        <path d="M34 190h42v26H34ZM84 190h42v26H84ZM134 190h42v26h-42ZM184 190h42v26h-42ZM234 190h42v26h-42ZM290 186h30v48h-30ZM328 186h30v26h-30Z" fill="#1c2430" />
        <rect x="34" y="150" width="312" height="32" rx="3" fill="#fff" />
        <text x="190" y="173" textAnchor="middle" fontSize={winner.length > 13 ? 16 : 20} fontWeight="800" fill="#17181b" className="font-display" letterSpacing="0.5">
          {winner.toUpperCase()} · CHAMPIONS
        </text>
        {[92, 288].map((x) => (
          <g key={x} style={{ transformOrigin: `${x}px 234px`, animation: "win-wheel 1.7s cubic-bezier(.2,.75,.3,1) 150ms backwards" }}>
            <circle cx={x} cy="234" r="19" fill="#101114" stroke="#33363d" strokeWidth="3" />
            <path d={`M${x} 222V246M${x - 12} 234H${x + 12}`} stroke="#c9ced6" strokeWidth="3" />
            <circle cx={x} cy="234" r="6" fill="#c9ced6" />
          </g>
        ))}
      </g>
      </g>
    </>
  );
}

export const SCENES: Record<string, Scene> = {
  tape: { headline: "Champions stuff", background: "#14171d", art: () => <Tape /> },
  red: { headline: "Off you go", background: "#24100f", art: () => <RedCard /> },
  lights: { headline: "Goodnight", background: "#08090b", art: () => <Lights /> },
  top: { headline: "Top corner", background: "#10161c", art: () => <TopCorner /> },
  bus: { headline: "Out of the way", background: "#15181f", art: (w) => <Bus winner={w} /> },
};

/** A win celebration at any size: the whole screen for the loser, a small stage in the shop. */
export function CelebrationScene({ id, winner, line, small = false }: { id: string; winner: string; line: string; small?: boolean }) {
  const scene = SCENES[id];
  if (!scene) return null;
  return (
    <div className="@container absolute inset-0 overflow-hidden text-white" style={{ background: scene.background }}>
      <svg viewBox="0 0 390 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        {scene.art(winner)}
      </svg>
      <div className="win-text absolute inset-x-0 top-[41%] px-[6cqw] text-center">
        <p className="font-display text-[13cqw] leading-[1.02] font-extrabold tracking-[-0.02em] [font-stretch:88%]">{scene.headline}</p>
        <p className={`mx-auto mt-[2.5cqw] font-medium text-white/85 ${small ? "text-[5cqw]" : "max-w-[320px] text-title"}`}>{line}</p>
      </div>
    </div>
  );
}
