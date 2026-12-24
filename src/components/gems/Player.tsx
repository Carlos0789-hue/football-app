"use client";

import type { ReactNode } from "react";
import type { CardFace } from "@/components/card/PlayerCard";
import { GemCard } from "./GemCard";
import { Frame } from "./Frame";
import { useLook, useMyName } from "./looks";
import "./gems.css";

/** A player's name in the style they wear. */
export function PlayerName({ name, children }: { name: string; children?: ReactNode }) {
  const look = useLook(name);
  return <NameStyle style={look.name}>{children ?? name}</NameStyle>;
}

export function NameStyle({ style, children }: { style: string | null; children: ReactNode }) {
  return style ? <span className={`gem-name gem-name-${style}`}>{children}</span> : <>{children}</>;
}

/** Puts a player's frame around their picture. */
export function PlayerFrame({ name, children }: { name: string; children: ReactNode }) {
  return <Frame frame={useLook(name).frame}>{children}</Frame>;
}

/** A player's card in the design they wear. Small cards stay still, to keep long lists smooth. */
export function NamedCard({ name, face, back, still }: { name: string; face: CardFace; back?: boolean; still?: boolean }) {
  const look = useLook(name);
  return <GemCard face={face} back={back} effect={look.effect} serial={still ? null : look.serial} still={still} />;
}

export function OwnCard(props: { face: CardFace; back?: boolean; still?: boolean }) {
  return <NamedCard name={useMyName() ?? ""} {...props} />;
}
