import { spread } from "@/components/gems/GemCard";
import { isBundle } from "@/lib/clans/ground";
import { CREST_COLOURS, SHAPES, SYMBOLS, type CrestLook } from "@/lib/clans/crest";

const WIDTH = 390;
const SEATS = spread(17, 700);

/** Rows of people. Some wear the clan's colour. */
function Crowd({ x, y, w, rows, gap = 7, colour, lean = 0 }: { x: number; y: number; w: number; rows: number; gap?: number; colour: string; lean?: number }) {
  const shirts = [colour, "#d9dce2", colour, "#8a8f9a", "#5b606b"];
  const per = Math.floor(w / gap);
  return (
    <g>
      {Array.from({ length: rows * per }, (_, i) => {
        const row = Math.floor(i / per);
        const v = SEATS[(i * 13 + row * 31) % SEATS.length];
        if (v < 0.16) return null;
        const px = x + (i % per) * gap + (row % 2) * (gap / 2);
        return <circle key={i} cx={px.toFixed(1)} cy={(y + row * gap * 0.95 + (px - x) * lean).toFixed(1)} r={gap * 0.34} fill={shirts[Math.floor(v * 97) % 5]} opacity={0.92} />;
      })}
    </g>
  );
}

function Banner({ id, x, y, w, h, fill, ink }: { id: string; x: number; y: number; w: number; h: number; fill: string; ink: string }) {
  if (isBundle(id)) return <image href={`/banners/${id}.webp`} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />;
  const n = 8;
  const s = w / n;
  return (
    <svg x={x} y={y} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <rect width={w} height={h} fill={fill} />
      {id === "stripes" && Array.from({ length: n / 2 }, (_, i) => <rect key={i} x={s * (i * 2 + 1)} width={s} height={h} fill={ink} />)}
      {id === "checks" && Array.from({ length: 24 }, (_, i) => (i + Math.floor(i / 8)) % 2 === 0 && <rect key={i} x={s * (i % 8)} y={(h / 3) * Math.floor(i / 8)} width={s} height={h / 3} fill={ink} />)}
      {id === "rays" && Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${w / 2} ${h}L${(w * (i * 2 - 3.4)) / 10} ${-h}h${w / 10}Z`} fill={ink} />)}
      {id === "waves" && [0.2, 0.62].map((t) => <path key={t} d={`M0 ${h * t}q${w / 8} ${-h * 0.3} ${w / 4} 0t${w / 4} 0t${w / 4} 0t${w / 4} 0v${h * 0.2}q${-w / 8} ${-h * 0.3} ${-w / 4} 0t${-w / 4} 0t${-w / 4} 0t${-w / 4} 0Z`} fill={ink} />)}
      <rect width={w} height={h} fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1.5" />
    </svg>
  );
}

/** The banner on its own, for lists. */
export function BannerArt({ id, crest }: { id: string; crest: CrestLook }) {
  const c = CREST_COLOURS.find((x) => x.id === crest.colour) ?? CREST_COLOURS[0];
  return (
    <svg viewBox="0 0 134 36" aria-hidden className="block w-full">
      <Banner id={id} x={0} y={0} w={134} h={36} fill={c.fill} ink={c.ink} />
    </svg>
  );
}

/** The clan's ground, from a park pitch (0) to a covered stadium (5). */
export function Stadium({ stage, banner, crest, label }: { stage: number; banner: string | null; crest: CrestLook; label: string }) {
  const c = CREST_COLOURS.find((x) => x.id === crest.colour) ?? CREST_COLOURS[0];
  const shape = SHAPES.find((s) => s.id === crest.shape) ?? SHAPES[0];
  const symbol = SYMBOLS.find((s) => s.id === crest.symbol) ?? SYMBOLS[0];
  // Dark clans still need seats that stand out at night.
  const seat = c.id === "black" ? "#6a6e78" : c.fill;
  const lit = stage >= 3;
  // Several grounds can be on one page, so day and night need their own names.
  const sky = lit ? "ground-night" : "ground-day";
  const top = stage >= 4 ? 58 : 92;
  return (
    <svg viewBox={`0 0 ${WIDTH} 220`} role="img" aria-label={label} className="block w-full">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lit ? "#0c1119" : "#1c2836"} />
          <stop offset="1" stopColor={lit ? "#1c2735" : "#4a5a6a"} />
        </linearGradient>
        <linearGradient id="ground-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={WIDTH} height="220" fill={`url(#${sky})`} />

      {stage < 3 && (
        <g fill="#26342f">
          {[14, 46, 84, 118, 286, 322, 352, 384].map((x, i) => (
            <ellipse key={x} cx={x} cy={126 - (i % 3) * 7} rx={24 + (i % 2) * 7} ry={26 + (i % 3) * 8} />
          ))}
          <path d="M0 122H390V220H0Z" />
        </g>
      )}

      {/* The main stand, straight ahead */}
      {stage >= 1 && (
        <g>
          {stage >= 4 && (
            <>
              <path d="M40 58H350L340 94H50Z" fill="#20242c" />
              <Crowd x={52} y={64} w={288} rows={4} gap={6.2} colour={seat} />
              <path d="M40 92H350V97H40Z" fill="#3a404b" />
            </>
          )}
          <path d={stage >= 2 ? "M50 96H340L322 148H68Z" : "M96 108H294L286 148H104Z"} fill="#262b34" />
          {stage >= 2 ? <Crowd x={66} y={102} w={262} rows={7} colour={seat} /> : <Crowd x={106} y={113} w={182} rows={5} colour={seat} />}
        </g>
      )}

      {/* The ends */}
      {stage >= 2 && (
        <g>
          <path d={stage >= 4 ? "M0 40L50 60V150L0 178Z" : "M0 82L52 96V150L0 178Z"} fill="#1d2129" />
          <path d={stage >= 4 ? "M390 40L340 60V150L390 178Z" : "M390 82L338 96V150L390 178Z"} fill="#1d2129" />
          <g transform="translate(-3 0)">
            <Crowd x={2} y={stage >= 4 ? 52 : 92} w={52} rows={stage >= 4 ? 15 : 9} colour={seat} lean={stage >= 4 ? 0.12 : 0.16} />
          </g>
          <g transform="translate(393 0) scale(-1 1)">
            <Crowd x={2} y={stage >= 4 ? 52 : 92} w={52} rows={stage >= 4 ? 15 : 9} colour={seat} lean={stage >= 4 ? 0.12 : 0.16} />
          </g>
        </g>
      )}

      {/* The big screen shows the crest */}
      {stage >= 4 && (
        <g>
          <rect x="163" y="60" width="64" height="38" rx="2" fill="#0b0d11" stroke="#4a505c" strokeWidth="1.5" />
          <g transform="translate(178.500 62) scale(0.7)">
            <path d={shape.d} fill={c.fill} stroke="#fff" strokeOpacity="0.4" />
            <path d={symbol.d} fill={c.ink} />
          </g>
        </g>
      )}

      {/* Floodlights */}
      {lit &&
        [30, 360].map((x) => (
          <g key={x}>
            {stage < 5 && <path d={`M${x - 1.500} 24h3v${top}h-3Z`} fill="#4a505c" />}
            <path d={`M${x - 14} 24h28L${x < 195 ? 270 : 330} 200H${x < 195 ? 60 : 120}Z`} fill="url(#ground-beam)" />
            {stage < 5 && (
              <>
                <rect x={x - 15} y="10" width="30" height="18" rx="2" fill="#2b303a" />
                {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={x - 9 + (i % 3) * 9} cy={15 + Math.floor(i / 3) * 8} r="3" fill="#fff" />)}
              </>
            )}
          </g>
        ))}

      {/* The roof */}
      {stage >= 5 && (
        <g>
          <path d="M0 0H390V34Q195 74 0 34Z" fill="#12151b" />
          <path d="M0 34Q195 74 390 34V40Q195 80 0 40Z" fill="#cfd4dc" />
          {Array.from({ length: 13 }, (_, i) => {
            const x = 15 + i * 30;
            const y = 34 + 20 * (1 - ((x - 195) / 195) ** 2);
            return (
              <g key={i}>
                <path d={`M${x} ${y}L${195 + (x - 195) * 0.72} 0`} stroke="#343a45" strokeWidth="1.5" />
                <circle cx={x} cy={y + 5} r="2.600" fill="#fff" />
              </g>
            );
          })}
        </g>
      )}

      {/* The pitch */}
      <path d="M62 148H328L390 182V220H0V182Z" fill={stage === 0 ? "#3d5a3c" : "#2f6b41"} />
      {stage > 0 && <path d="M115 148h53l-24 72H60ZM222 148h53l55 72h-84Z" fill="#fff" opacity="0.05" />}
      <path d="M76 153H314L378 214H12ZM195 153V214M160 183a35 11 0 1 0 70 0 35 11 0 1 0-70 0" fill="none" stroke="#fff" strokeOpacity={stage === 0 ? 0.45 : 0.8} strokeWidth="1.300" />
      {[
        [44, 183, 1],
        [346, 183, -1],
      ].map(([x, y, d]) => (
        <path key={x} d={`M${x + d * 9} ${y - 9}V${y - 26}L${x - d * 6} ${y - 14}V${y + 5}`} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      ))}

      {banner && (
        <g>
          {stage === 0 && <path d="M118 130V158M272 130V158" stroke="#8d8577" strokeWidth="3" />}
          <Banner id={banner} x={stage >= 2 ? 128 : 135} y={stage >= 2 ? 112 : 120} w={stage >= 2 ? 134 : 120} h={stage >= 2 ? 36 : 28} fill={c.fill} ink={c.ink} />
        </g>
      )}
    </svg>
  );
}
