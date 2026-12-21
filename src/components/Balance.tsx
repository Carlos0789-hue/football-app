"use client";

import { useStore } from "@/state/store";
import { coins } from "@/lib/format";
import { CoinMark } from "./icons";

export function Balance() {
  const { balance, ready } = useStore();
  return (
    <span className="tabular inline-flex h-8 items-center gap-1.5 rounded-full border border-hairline-strong px-3 text-caption font-semibold" aria-label={`${coins(balance)} coins`}>
      <CoinMark />
      <span className={ready ? "" : "opacity-0"}>{coins(balance)}</span>
    </span>
  );
}
