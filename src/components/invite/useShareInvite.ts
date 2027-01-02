"use client";

import { useEffect, useState } from "react";
import { useMyName } from "@/components/gems/looks";
import { invitePath } from "@/lib/invite/rules";

export const INVITE_TEXT = "I'm on Futero: football bets against friends, played for coins, never real money. Think you can beat me?";

/** Opens the phone's share menu with the player's own invite link, or copies it on a computer. */
export function useShareInvite() {
  const name = useMyName();
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2_400);
    return () => clearTimeout(t);
  }, [note]);

  const link = () => `${window.location.origin}${invitePath(name ?? "")}`;

  async function copy(text?: string) {
    if (!name) return;
    try {
      await navigator.clipboard.writeText(text ? `${text} ${link()}` : link());
      setNote("Link copied");
    } catch {
      setNote("Copying didn't work. Hold the link to copy it.");
    }
  }

  async function share(text: string = INVITE_TEXT, picture?: File | null) {
    if (!name) return;
    const files = picture && navigator.canShare?.({ files: [picture] }) ? [picture] : undefined;
    if (!navigator.share) return copy(text);
    try {
      // Some apps drop the link when a picture comes along, so then it goes into the text.
      await navigator.share(files ? { files, text: `${text} ${link()}` } : { text, url: link() });
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy(text);
    }
  }

  return { name, note, share, copy, link };
}
