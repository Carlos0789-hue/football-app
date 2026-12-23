"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

export interface Look {
  effect: string | null;
  serial: number | null;
  frame: string | null;
  name: string | null;
}

export const NO_LOOK: Look = { effect: null, serial: null, frame: null, name: null };

/**
 * What players wear, by username. Names asked for in the same moment are fetched
 * together, so a leaderboard of 100 players costs one request.
 */
const known = new Map<string, Look>();
const asked = new Set<string>();
const listeners = new Set<() => void>();
let waiting: string[] = [];

const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

async function fetchWaiting() {
  const names = waiting;
  waiting = [];
  for (let i = 0; i < names.length; i += 200) {
    const part = names.slice(i, i + 200);
    try {
      const { data, error } = await createClient().rpc("looks_for", { p_names: part });
      if (error) throw error;
      const found = new Map((data as { username: string; effect: string | null; effect_serial: number | null; frame: string | null; name_style: string | null }[]).map((r) => [r.username, r]));
      for (const n of part) {
        const r = found.get(n);
        known.set(n, r ? { effect: r.effect, serial: r.effect_serial, frame: r.frame, name: r.name_style } : NO_LOOK);
      }
    } catch {
      // Without looks everybody simply appears as normal.
    }
  }
  tell();
}

function ask(name: string) {
  if (asked.has(name)) return;
  asked.add(name);
  if (waiting.push(name) === 1) queueMicrotask(() => void fetchWaiting());
}

/** Shows a player's new look at once after a change in the shop. */
export function setLook(name: string, look: Look) {
  asked.add(name);
  known.set(name, look);
  tell();
}

export function useLook(name: string | null | undefined): Look {
  useEffect(() => {
    if (name) ask(name);
  }, [name]);
  return useSyncExternalStore(subscribe, () => (name && known.get(name)) || NO_LOOK, () => NO_LOOK);
}

/** The signed-in player's username, or null. */
let me: string | null = null;
let meAsked: Promise<void> | null = null;
export function useMyName(): string | null {
  useEffect(() => {
    if (meAsked) return;
    try {
      const supabase = createClient();
      const read = () =>
        (meAsked = Promise.resolve(supabase.rpc("my_profile")).then(({ data }) => {
          me = (data as { username: string }[] | null)?.[0]?.username ?? null;
          tell();
        }));
      void read();
      // Another player can sign in on the same device without a reload.
      supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(() => void read(), 0);
      });
    } catch {
      // Not configured: nobody is signed in.
    }
  }, []);
  return useSyncExternalStore(subscribe, () => me, () => null);
}
