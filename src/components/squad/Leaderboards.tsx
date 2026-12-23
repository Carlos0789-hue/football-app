"use client";

import { useState } from "react";
import { LeaderboardView } from "@/components/LeaderboardView";
import { TeamLeaderboard } from "./TeamLeaderboard";

/** The two leaderboards: how well you bet, and how well your team plays. */
export function Leaderboards() {
  const [board, setBoard] = useState<"betting" | "team">("betting");
  return (
    <>
      <div className="mx-auto flex max-w-[560px] gap-6 border-b border-hairline px-5">
        {(["betting", "team"] as const).map((b) => (
          <button key={b} type="button" aria-pressed={board === b} onClick={() => setBoard(b)} className={`-mb-px h-12 border-b-2 text-body font-semibold capitalize ${board === b ? "border-text" : "border-transparent text-text-secondary"}`}>
            {b}
          </button>
        ))}
      </div>
      {board === "betting" ? <LeaderboardView /> : <TeamLeaderboard />}
    </>
  );
}
