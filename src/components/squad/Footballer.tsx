import type { ReactNode } from "react";
import type { CardView } from "@/app/actions/squad";
import { CoinMark, Icon } from "@/components/icons";
import { Kit } from "@/components/Kit";
import { CLUBS } from "@/lib/data/clubs";
import { coins } from "@/lib/format";

const TIER_TEXT = { bronze: "text-[#c08d66]", silver: "text-[#c9ced6]", gold: "text-gold" } as const;

export function flag(cc: string | null) {
  if (!cc || cc.length !== 2) return "";
  return String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function Rating({ card, className = "" }: { card: Pick<CardView, "rating" | "tier">; className?: string }) {
  return <span className={`tabular font-display font-extrabold ${TIER_TEXT[card.tier]} ${className}`}>{card.rating}</span>;
}

/** How many times the coins a special card earns. Sits on the corner of its shirt. */
export function Multiplier({ card }: { card: Pick<CardView, "multiplier"> }) {
  if (card.multiplier <= 1) return null;
  return (
    <span className="tabular absolute -bottom-1 -left-1.5 rounded-full bg-gold px-1.5 text-[10px] leading-4 font-bold text-bg" aria-label={`${card.multiplier} times the coins`}>
      {card.multiplier}×
    </span>
  );
}

export function Price({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`tabular inline-flex items-center gap-1 font-semibold ${className}`}>
      <CoinMark size={12} />
      {coins(value)}
    </span>
  );
}

/** How the price moved after the last gameweek. */
export function Change({ value }: { value: number }) {
  if (!value) return null;
  return (
    <span className={`tabular text-micro font-semibold ${value > 0 ? "text-win" : "text-loss"}`} aria-label={`Price ${value > 0 ? "up" : "down"} ${Math.abs(value)} percent`}>
      {value > 0 ? "▲" : "▼"} {Math.abs(value)}%
    </span>
  );
}

/** A footballer on the pitch or the bench: rating, shirt in club colours and name. */
export function Tile({
  card,
  captain,
  chemistry,
  points,
  dim,
  mark,
}: {
  card: CardView;
  captain?: boolean;
  chemistry?: number;
  /** Shown in place of the chemistry dots once a gameweek is running. */
  points?: number;
  dim?: boolean;
  mark?: "on" | "off";
}) {
  return (
    <span className={`flex w-full flex-col items-center ${dim ? "opacity-45" : ""}`}>
      <span className={`relative grid h-[52px] w-[50px] place-items-center rounded-[var(--radius-sm)] ${card.special ? "bg-gold-soft ring-1 ring-gold" : "bg-bg/70"}`}>
        <Kit club={CLUBS[card.clubId]} size={34} />
        <Multiplier card={card} />
        <Rating card={card} className="absolute top-0.5 left-1 text-micro" />
        {captain && <span className="absolute -top-1.5 -right-1.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-text text-[10px] leading-none font-bold text-bg" aria-label="Captain">C</span>}
        {mark && <span className={`absolute -right-1.5 -bottom-1 rounded-full px-1 text-[9px] font-bold ${mark === "on" ? "bg-win text-bg" : "bg-loss text-bg"}`}>{mark === "on" ? "IN" : "OUT"}</span>}
      </span>
      <span className="mt-1 w-full truncate text-center text-micro font-semibold">{card.shortName}</span>
      {points !== undefined ? (
        <span className="tabular text-micro font-bold">{points}</span>
      ) : chemistry !== undefined ? (
        <span className="mt-0.5 flex h-[14px] items-center gap-[3px]" aria-label={`Chemistry ${chemistry} of 3`}>
          {[1, 2, 3].map((i) => (
            <span key={i} className={`h-1 w-1 rounded-full ${i <= chemistry ? "bg-text" : "bg-hairline-strong"}`} />
          ))}
        </span>
      ) : (
        <span className="text-[10px] leading-[14px] text-text-tertiary">{card.position}</span>
      )}
    </span>
  );
}

export function EmptyTile({ label }: { label: string }) {
  return (
    <span className="flex w-full flex-col items-center">
      <span className="grid h-[52px] w-[50px] place-items-center rounded-[var(--radius-sm)] border border-dashed border-text-tertiary text-text-secondary">
        <Icon name="plus" size={18} />
      </span>
      <span className="mt-1 text-micro text-text-secondary">{label}</span>
      <span className="h-[14px]" />
    </span>
  );
}

/** One line in a list: shirt, name, club, rating and whatever goes on the right. */
export function Row({ card, detail, children }: { card: CardView; detail?: ReactNode; children?: ReactNode }) {
  return (
    <span className="flex w-full items-center gap-3 py-2.5 text-left">
      <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-sm)] ${card.special ? "bg-gold-soft ring-1 ring-gold" : "bg-surface-raised"}`}>
        <Kit club={CLUBS[card.clubId]} size={28} />
        <Multiplier card={card} />
      </span>
      <Rating card={card} className="w-6 shrink-0 text-title" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold">{card.name}</span>
        <span className="block truncate text-caption text-text-secondary">
          {detail ?? (
            <>
              {card.position} · {CLUBS[card.clubId].name} <span aria-hidden>{flag(card.nation)}</span>
            </>
          )}
        </span>
      </span>
      {children}
    </span>
  );
}
