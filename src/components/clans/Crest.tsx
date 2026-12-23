import { CREST_COLOURS, SHAPES, SYMBOLS, type CrestLook } from "@/lib/clans/crest";

export function Crest({ look, size = 44 }: { look: CrestLook; size?: number }) {
  const shape = SHAPES.find((s) => s.id === look.shape) ?? SHAPES[0];
  const symbol = SYMBOLS.find((s) => s.id === look.symbol) ?? SYMBOLS[0];
  const colour = CREST_COLOURS.find((c) => c.id === look.colour) ?? CREST_COLOURS[0];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0">
      <path d={shape.d} fill={colour.fill} stroke="rgb(255 255 255 / 0.22)" strokeWidth="1.2" strokeLinejoin="round" />
      <path d={symbol.d} fill={colour.ink} />
    </svg>
  );
}
