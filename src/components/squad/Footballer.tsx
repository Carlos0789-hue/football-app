import type { ReactNode } from "react";
import type { CardView } from "@/app/actions/squad";
import { CoinMark, Icon } from "@/components/icons";
import { FootballerCard } from "@/components/card/FootballerCard";
import { CLUBS } from "@/lib/data/clubs";
import { coins } from "@/lib/format";
import { editionDesign } from "@/lib/gems/catalog";
import { useTeamJersey } from "./TeamJersey";

export function flag(cc: string | null) {
  if (!cc || cc.length !== 2) return "";
  return String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Black and gold, for the special cards that can only be earned. */
const SPECIAL = { art: "footballer-special", light: "#6b4a10" };

/** A footballer's card in the jersey of the team on screen. Fills the width it is given. */
export function Face({ card, small }: { card: CardView; small?: boolean }) {
  const jersey = useTeamJersey();
  const { tier, rating, position, shortName, shirtNumber, clubId, special, edition } = card;
  return (
    <span className="relative block w-full">
      <FootballerCard face={{ tier, rating, position, name: shortName, shirtNumber, jersey, club: CLUBS[clubId].code }} small={small} design={edition ? editionDesign(edition) : special ? SPECIAL : undefined} />
      <Multiplier card={card} />
    </span>
  );
}

/** How many times the coins a special card earns. Sits on the corner of the card. */
export function Multiplier({ card }: { card: Pick<CardView, "multiplier"> }) {
  if (card.multiplier <= 1) return null;
  return (
    <span className="tabular absolute bottom-0 left-0 rounded-full bg-gold px-1.5 text-[10px] leading-4 font-bold text-bg" aria-label={`${card.multiplier} times the coins`}>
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

/** A footballer on the pitch or the bench: card, name and club. */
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
      <span className="relative w-full">
        <Face card={card} small />
        {captain && <span className="absolute top-0.5 left-0 grid h-[18px] w-[18px] place-items-center rounded-full bg-accent text-[10px] leading-none font-bold text-on-accent shadow" aria-label="Captain">C</span>}
        {mark && <span className={`absolute right-0 bottom-0.5 rounded-full px-1 text-[9px] font-bold ${mark === "on" ? "bg-win text-bg" : "bg-loss text-bg"}`}>{mark === "on" ? "IN" : "OUT"}</span>}
      </span>
      <span className="mt-0.5 w-full truncate text-center text-micro font-semibold">{card.shortName}</span>
      {points !== undefined ? (
        <span className="tabular text-micro font-bold">{points}</span>
      ) : chemistry !== undefined ? (
        <span className="flex h-[14px] items-center gap-[3px] text-[10px] leading-none text-text-tertiary" aria-label={`${CLUBS[card.clubId].name}, chemistry ${chemistry} of 3`}>
          <span className="mr-0.5">{CLUBS[card.clubId].code}</span>
          {[1, 2, 3].map((i) => (
            <span key={i} className={`h-1 w-1 rounded-full ${i <= chemistry ? "bg-text" : "bg-hairline-strong"}`} />
          ))}
        </span>
      ) : (
        <span className="text-[10px] leading-[14px] text-text-tertiary">{CLUBS[card.clubId].code}</span>
      )}
    </span>
  );
}

export function EmptyTile({ label }: { label: string }) {
  return (
    <span className="flex w-full flex-col items-center">
      <span className="my-[6%] grid aspect-[7/8] w-[86%] place-items-center rounded-[var(--radius-sm)] border border-dashed border-text-tertiary text-text-secondary">
        <Icon name="plus" size={18} />
      </span>
      <span className="mt-1 text-micro text-text-secondary">{label}</span>
      <span className="h-[14px]" />
    </span>
  );
}

/** One line in a list: card, name, club and whatever goes on the right. */
export function Row({ card, detail, children }: { card: CardView; detail?: ReactNode; children?: ReactNode }) {
  return (
    <span className="flex w-full items-center gap-3 py-1.5 text-left">
      <span className="w-14 shrink-0">
        <Face card={card} small />
      </span>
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
