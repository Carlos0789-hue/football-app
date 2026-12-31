"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { requestFriend } from "@/app/actions/social";
import { useMyName } from "@/components/gems/looks";
import { joinHref } from "@/lib/invite/rules";
import { useStore } from "@/state/store";

const solid = "pressable flex h-14 w-full items-center justify-center rounded-full bg-accent text-title font-bold text-on-accent disabled:opacity-60";

const still = () => () => {};

/** New players create an account; players who already have one can add the inviter. */
export function JoinActions({ username }: { username: string | null }) {
  const store = useStore();
  // This part of the page arrives late, when the store may already know the player. The first render must match the server's.
  const mode = useSyncExternalStore(still, () => store.mode, () => "loading");
  const me = useMyName();
  const [sent, setSent] = useState<"no" | "busy" | "requested" | "friends" | "failed">("no");

  if (mode === "account" && me && username === me)
    return (
      <>
        <p className="mb-3 text-center text-caption text-text-secondary">This is what your friends see.</p>
        <Link href="/invite" className={solid}>Send my invite</Link>
      </>
    );
  if (mode === "account")
    return username ? (
      <>
        <button
          type="button"
          disabled={sent === "busy" || sent === "requested" || sent === "friends"}
          onClick={async () => {
            setSent("busy");
            const r = await requestFriend(username).catch(() => null);
            setSent(r?.ok ? r.status : "failed");
          }}
          className={solid}
        >
          {sent === "requested" ? "Friend request sent" : sent === "friends" ? "You're friends" : `Add @${username} as a friend`}
        </button>
        {sent === "failed" && <p className="mt-2 text-center text-caption text-loss" role="alert">That didn&apos;t work. Try again.</p>}
      </>
    ) : (
      <Link href="/" className={solid}>Open Futero</Link>
    );
  return (
    <>
      <Link href={joinHref(username)} className={solid}>Create my card</Link>
      <p className="mt-3 text-center text-caption text-text-secondary">
        Already playing? <Link href="/login" className="font-semibold text-text">Sign in</Link>
      </p>
    </>
  );
}
