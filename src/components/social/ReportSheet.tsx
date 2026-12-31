"use client";

import { useState } from "react";
import { blockPlayer, reportPlayer } from "@/app/actions/safety";
import { REPORT_REASONS, type ReportReason } from "@/lib/social/safety";
import { Sheet } from "../clans/Sheet";
import { ErrorLine, lineButton, solidButton } from "../clans/ui";

/** Report a player, then offer to block them. `onBlocked` runs after a block. */
export function ReportSheet({ id, username, onClose, onBlocked }: { id: string; username: string; onClose: () => void; onBlocked: () => void }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(what: () => Promise<boolean>, then: () => void) {
    setBusy(true);
    const ok = await what().catch(() => false);
    setBusy(false);
    setError(ok ? null : "That didn't work. Please try again.");
    if (ok) then();
  }

  return (
    <Sheet title={sent ? "Thanks for telling us" : `Report @${username}`} onClose={onClose}>
      {sent ? (
        <div className="mt-2 space-y-3 pb-2">
          <p className="text-caption text-text-secondary">We look at every report. You can also block @{username}: no more messages, requests or challenges from them.</p>
          <button type="button" disabled={busy} onClick={() => act(() => blockPlayer(id), onBlocked)} className={solidButton}>Block @{username}</button>
          <button type="button" onClick={onClose} className={lineButton}>Done</button>
        </div>
      ) : (
        <div className="mt-2 space-y-3 pb-2">
          <p className="text-caption text-text-secondary">What&apos;s wrong? We get their latest messages to you with the report. They won&apos;t know it was you.</p>
          {REPORT_REASONS.map((r) => (
            <button key={r.id} type="button" disabled={busy} onClick={() => act(() => reportPlayer(id, r.id as ReportReason), () => setSent(true))} className={lineButton}>
              {r.label}
            </button>
          ))}
        </div>
      )}
      <ErrorLine>{error}</ErrorLine>
    </Sheet>
  );
}
