"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/** Sign-in pill when signed out; the player's initial when signed in. */
export function AccountButton() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    let supabase;
    try {
      supabase = createClient();
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(null);
      return;
    }
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (user === undefined) return <span className="h-8 w-8" aria-hidden />;
  if (!user)
    return (
      <Link href="/login" className="pressable inline-flex h-8 items-center rounded-full bg-accent px-3.5 text-caption font-semibold text-on-accent">
        Sign in
      </Link>
    );
  const name = (user.user_metadata?.username as string | undefined) ?? user.email ?? "?";
  return (
    <Link href="/profile" aria-label="Your profile" className="pressable grid h-8 w-8 place-items-center rounded-full border border-hairline-strong text-caption font-bold uppercase">
      {name.charAt(0)}
    </Link>
  );
}
