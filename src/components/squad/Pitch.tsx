import type { CardView } from "@/app/actions/squad";
import { slots, type Lineup, type TeamScore } from "@/lib/squad/lineup";
import type { Position } from "@/lib/squad/players";
import { EmptyTile, Tile } from "./Footballer";

const LINES: Position[] = ["FWD", "MID", "DEF", "GK"];

/**
 * The eleven on a pitch with the bench below. With `score` it shows points from a
 * locked gameweek; otherwise chemistry. Without `onSlot` it is only a picture.
 */
export function Pitch({
  lineup,
  cards,
  chemistry,
  score,
  onSlot,
  onBench,
}: {
  lineup: Lineup;
  cards: CardView[];
  chemistry?: Record<string, number>;
  score?: TeamScore;
  onSlot?: (slot: number) => void;
  onBench?: (index: number) => void;
}) {
  const byId = new Map(cards.map((c) => [c.cardId, c]));
  const places = slots(lineup.formation);
  const scoreOf = new Map(score?.cards.map((c) => [c.cardId, c]));

  const tile = (cardId: string, bench: boolean) => {
    const card = byId.get(cardId)!;
    const s = scoreOf.get(cardId);
    return (
      <Tile
        card={card}
        captain={lineup.captain === cardId}
        chemistry={bench ? undefined : chemistry?.[cardId]}
        points={score && s ? s.points : undefined}
        mark={s?.sub}
        dim={s?.sub === "off"}
      />
    );
  };
  const wrap = (key: string, label: string, content: React.ReactNode, onClick?: () => void) =>
    onClick ? (
      <button key={key} type="button" aria-label={label} onClick={onClick} className="pressable w-[66px] shrink">
        {content}
      </button>
    ) : (
      <span key={key} className="w-[66px] shrink">
        {content}
      </span>
    );

  return (
    <div>
      <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-surface">
        <svg viewBox="0 0 350 440" preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-hairline" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
          {[0, 2, 4, 6].map((i) => (
            <rect key={i} x="0" y={i * 55} width="350" height="55" fill="rgb(255 255 255 / 0.018)" stroke="none" />
          ))}
          <path d="M12 12H338V428H12ZM12 220H338M95 12V70H255V12M95 428V370H255V428M140 12V34H210V12M140 428V406H210V428" vectorEffect="non-scaling-stroke" />
          <ellipse cx="175" cy="220" rx="44" ry="44" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative space-y-3 px-1.5 py-5">
          {LINES.map((line) => (
            <div key={line} className="flex justify-evenly">
              {places.map((pos, slot) => {
                if (pos !== line) return null;
                const id = lineup.starters[slot];
                const card = id ? byId.get(id) : undefined;
                return wrap(String(slot), card ? `${card.name}, ${pos}` : `Choose a ${pos}`, card ? tile(id, false) : <EmptyTile label={pos} />, onSlot && (() => onSlot(slot)));
              })}
            </div>
          ))}
        </div>
      </div>
      {(lineup.bench.length > 0 || onBench) && (
        <div className="mt-4">
          <p className="mb-2 text-caption font-medium text-text-secondary">Bench</p>
          <div className="flex justify-between">
            {[0, 1, 2, 3, 4].map((i) => {
              const id = lineup.bench[i];
              const card = id ? byId.get(id) : undefined;
              if (!card && !onBench) return <span key={i} className="w-[66px] shrink" />;
              return wrap(`b${i}`, card ? `${card.name}, bench` : "Add a substitute", card ? tile(id, true) : <EmptyTile label={`Sub ${i + 1}`} />, onBench && (() => onBench(i)));
            })}
          </div>
        </div>
      )}
    </div>
  );
}
