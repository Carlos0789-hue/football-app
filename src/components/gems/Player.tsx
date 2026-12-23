"use client";

import type { ReactNode } from "react";
import { CardEffect } from "./CardEffect";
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

/** Puts a player's card effect over their card. Small cards stay still, to keep long lists smooth. */
export function PlayerCardEffect({ name, still, children }: { name: string; still?: boolean; children: ReactNode }) {
  const look = useLook(name);
  return (
    <CardEffect effect={look.effect} serial={still ? null : look.serial} still={still}>
      {children}
    </CardEffect>
  );
}

export function MyCardEffect({ still, children }: { still?: boolean; children: ReactNode }) {
  return (
    <PlayerCardEffect name={useMyName() ?? ""} still={still}>
      {children}
    </PlayerCardEffect>
  );
}
