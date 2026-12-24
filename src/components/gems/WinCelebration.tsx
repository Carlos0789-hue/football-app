"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nextCelebration, setCelebrationsHidden, type Celebration } from "@/app/actions/gems";
import { useStore } from "@/state/store";
import { CelebrationScene } from "./CelebrationScene";

const EVERY = 5 * 60_000;

/** Shows the loser of a friend bet or duel the winner's celebration. Can be closed at once and switched off for good. */
export function WinCelebration() {
  const { mode } = useStore();
  const [show, setShow] = useState<Celebration | null>(null);
  const [hidden, setHidden] = useState<"no" | "saving" | "yes" | "failed">("no");
  const asked = useRef(0);
  const close = useCallback(() => setShow(null), []);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (mode !== "account") return;
    const look = () => {
      if (document.visibilityState !== "visible" || Date.now() - asked.current < EVERY) return;
      asked.current = Date.now();
      nextCelebration()
        .then((c) => {
          if (!c) return;
          setHidden("no");
          setShow(c);
        })
        .catch(() => {});
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [mode]);

  useEffect(() => {
    if (!show) return;
    button.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [show, close]);

  if (!show) return null;
  const line = `${show.winner} beat you in a ${show.source === "duel" ? "duel" : "friend bet"}`;
  return (
    <div role="dialog" aria-modal="true" aria-label={line} className="fixed inset-0 z-[60]">
      <CelebrationScene id={show.id} winner={show.winner} line={line} />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[420px] px-5 text-center" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <button ref={button} type="button" onClick={close} className="pressable h-12 w-full rounded-full bg-white text-body font-semibold text-[#0b0b0c]">
          Close
        </button>
        <button
          type="button"
          disabled={hidden === "saving" || hidden === "yes"}
          onClick={async () => {
            setHidden("saving");
            setHidden((await setCelebrationsHidden(true).catch(() => false)) ? "yes" : "failed");
          }}
          className="mt-1 h-11 w-full text-caption font-medium text-white/80"
        >
          {hidden === "yes" ? "Off. Turn them on again in the gem shop" : hidden === "failed" ? "That didn't work. Tap to try again" : "Don't show win celebrations"}
        </button>
      </div>
    </div>
  );
}
