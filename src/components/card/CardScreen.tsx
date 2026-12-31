"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { loadCard, type MyCard } from "@/app/actions/card";
import { CardSetup } from "./CardSetup";
import { CardView } from "./CardView";

type State = { is: "loading" } | { is: "failed" } | { is: "signed-out" } | { is: "new" } | { is: "card"; card: MyCard };

async function read(): Promise<State> {
  try {
    const r = await loadCard();
    if (!r.signedIn) return { is: "signed-out" };
    return r.card ? { is: "card", card: r.card } : { is: "new" };
  } catch {
    return { is: "failed" };
  }
}

export function CardScreen() {
  const [state, setState] = useState<State>({ is: "loading" });

  const reload = useCallback(async () => {
    const next = await read();
    // A failed refresh keeps the card that is already on screen.
    setState((s) => (next.is === "failed" && s.is === "card" ? s : next));
  }, []);

  useEffect(() => {
    let gone = false;
    void read().then((s) => {
      if (!gone) setState(s);
    });
    return () => {
      gone = true;
    };
  }, []);

  if (state.is === "loading") return <div className="mx-auto mt-6 aspect-[5/7] w-[260px] animate-pulse rounded-[var(--radius-md)] bg-surface" role="status" aria-label="Loading your card" />;
  if (state.is === "card") return <CardView card={state.card} reload={reload} />;
  if (state.is === "new") return <CardSetup onDone={reload} />;
  if (state.is === "failed")
    return (
      <div className="py-16 text-center">
        <p className="text-title font-semibold">We couldn&apos;t load your card</p>
        <p className="mt-1 text-caption text-text-secondary">Check your connection and try again.</p>
        <button type="button" onClick={() => void reload()} className="pressable mt-5 h-11 rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
          Try again
        </button>
      </div>
    );
  return (
    <div className="py-16 text-center">
      <p className="text-title font-semibold">Get your own player card</p>
      <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">Create an account, choose your style and let your betting results build your card.</p>
      <Link href="/signup" className="pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-accent px-6 text-body font-semibold text-on-accent">
        Create an account
      </Link>
      <p className="mt-4 text-caption text-text-secondary">
        Already playing? <Link href="/login" className="font-semibold text-text">Sign in</Link>
      </p>
    </div>
  );
}
