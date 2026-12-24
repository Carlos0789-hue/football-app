"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadCabinet, type CabinetData, type CabinetResult } from "@/app/actions/trophies";
import { CAREER_TROPHIES, NOT_SHOWN_YET, SEASON_TROPHIES, TASK_TROPHIES, seasonName, type TrophyId } from "@/lib/trophies/catalog";
import { useStore } from "@/state/store";
import { TrophyArt, TrophyDefs } from "./TrophyArt";

/** One place in the cabinet, won or still empty. */
interface Slot {
  id: TrophyId;
  name: string;
  how: string;
  won: boolean;
  /** Short line under the name. */
  note: string;
  /** Every time it was won, for the detail sheet. */
  dates: string[];
  progress: { value: number; goal: number } | null;
  fresh: boolean;
}

const subscribe = () => () => {};

const day = (ms: number, month: "short" | "long") => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month, year: "numeric" });

function onceSlots(trophies: typeof CAREER_TROPHIES | typeof TASK_TROPHIES, data: CabinetData | null): Slot[] {
  return trophies.map((t) => {
    const item = data?.once.find((c) => c.id === t.id);
    const wonAt = item?.wonAt ?? null;
    const value = item?.progress ?? null;
    return {
      ...t,
      won: wonAt !== null,
      note: wonAt !== null ? day(wonAt, "short") : value !== null && t.goal > 1 ? `${value} of ${t.goal}` : "Not won yet",
      dates: wonAt !== null ? [day(wonAt, "long")] : [],
      progress: wonAt === null && value !== null && t.goal > 1 ? { value, goal: t.goal } : null,
      fresh: item?.fresh ?? false,
    };
  });
}

/** Cups carry their own name instead of a season. */
const named = (id: TrophyId, season: string) => (id === "public-cup" || id === "clan-cup" ? season : seasonName(season));

function seasonSlots(data: CabinetData | null): Slot[] {
  return SEASON_TROPHIES.map((t) => {
    const seasons = data?.seasons.find((s) => s.id === t.id)?.seasons ?? [];
    return {
      ...t,
      won: seasons.length > 0,
      note: seasons.length > 1 ? `Won ${seasons.length} times` : seasons.length ? named(t.id, seasons[0]) : "Not won yet",
      dates: seasons.map((s) => named(t.id, s)),
      progress: null,
      fresh: false,
    };
  }).filter((s) => s.won || !NOT_SHOWN_YET.includes(s.id));
}

/** A player's own cabinet, or a friend's when a username is given. */
export function Cabinet({ username }: { username?: string }) {
  // The page can hydrate after the store already knows who is signed in, so the
  // first render always matches the server's.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const store = useStore();
  const mode = hydrated ? store.mode : "loading";
  const [result, setResult] = useState<CabinetResult | "loading" | "failed">("loading");
  const [open, setOpen] = useState<Slot | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const load = useCallback(async () => {
    setResult("loading");
    try {
      setResult(await loadCabinet(username));
    } catch {
      setResult("failed");
    }
  }, [username]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (mode === "account") void load();
  }, [mode, load]);

  const signedOut = mode === "practice" || (typeof result === "object" && result.state === "signed_out");
  if (signedOut && username !== undefined) return <Message title="Sign in to see this cabinet" text="Friends can look at each other's trophies." href="/login" action="Sign in" />;
  if (!signedOut) {
    if (result === "loading") return <div className="h-64" aria-busy="true" />;
    if (result === "failed")
      return (
        <Message title="The cabinet didn't open" text="Your trophies are safe. Try again in a moment.">
          <button type="button" onClick={load} className={actionClass}>
            Try again
          </button>
        </Message>
      );
    if (result.state === "unknown_user") return <Message title="No player with that name" text="Check the username and try again." />;
    if (result.state === "not_friends") return <Message title="This cabinet is for friends" text={`Add @${username} as a friend to see their trophies.`} href="/community" action="Add a friend" />;
  }

  const data = !signedOut && typeof result === "object" && result.state === "ok" ? result.cabinet : null;
  const career = onceSlots(CAREER_TROPHIES, data);
  const tasks = onceSlots(TASK_TROPHIES, data);
  const seasons = seasonSlots(data);
  const seasonWins = seasons.reduce((n, s) => n + s.dates.length, 0);
  const won = [...career, ...tasks].filter((s) => s.won).length + seasonWins;

  return (
    <div className="mx-auto max-w-[560px] px-5 pt-6">
      <TrophyDefs />
      <h1 className="font-display text-display font-bold [font-stretch:105%]">{data && !data.mine ? `${data.name}'s trophies` : "Trophy cabinet"}</h1>
      <p className="mt-1 text-body text-text-secondary">
        {won === 0 ? (data && !data.mine ? "Nothing won yet." : "Win your first trophy and it stays here forever.") : `${won} ${won === 1 ? "trophy" : "trophies"}, kept forever.`}
      </p>
      {signedOut && (
        <Link href="/signup" className="pressable mt-5 grid h-12 place-items-center rounded-full bg-text text-body font-semibold text-bg">
          Create an account to start collecting
        </Link>
      )}

      <Shelves title="Seasons and cups" slots={seasons} onOpen={setOpen} />
      <Shelves title="Career" count={`${career.filter((s) => s.won).length} of ${career.length}`} slots={career} onOpen={setOpen} />
      <Shelves title="Daily tasks" count={`${tasks.filter((s) => s.won).length} of ${tasks.length}`} slots={tasks} onOpen={setOpen} />
      {open && <Detail slot={open} onClose={close} />}
    </div>
  );
}

const actionClass = "pressable mt-5 inline-grid h-11 place-items-center rounded-full bg-text px-6 text-body font-semibold text-bg";

function Message({ title, text, href, action, children }: { title: string; text: string; href?: string; action?: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[560px] px-5 py-20 text-center">
      <p className="text-title font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-[300px] text-caption text-text-secondary">{text}</p>
      {href && (
        <Link href={href} className={actionClass}>
          {action}
        </Link>
      )}
      {children}
    </div>
  );
}

/** Rows of three trophies, each row standing on its own shelf. */
function Shelves({ title, count, slots, onOpen }: { title: string; count?: string; slots: Slot[]; onOpen: (s: Slot) => void }) {
  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between">
        <h2 className="text-title font-semibold">{title}</h2>
        {count && <span className="tabular text-caption text-text-secondary">{count}</span>}
      </div>
      <ul className="mt-5 grid grid-cols-3 gap-y-7">
        {slots.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onOpen(s)} aria-label={`${s.name}, ${s.won ? "won" : "not won yet"}`} className="group flex h-full w-full flex-col justify-start text-center">
              <TrophyArt id={s.id} won={s.won} className={`mx-auto block w-[74%] max-w-[112px] transition-transform duration-200 group-active:scale-[0.97] ${s.fresh ? "animate-rise" : ""}`} />
              <span className="block h-2 w-full border-t border-hairline-strong bg-surface-raised" />
              <span className={`mt-2.5 block w-full px-1 text-caption font-semibold ${s.won ? "text-text" : "text-text-secondary"}`}>{s.name}</span>
              <span className={`tabular mt-0.5 block w-full px-1 text-micro ${s.fresh ? "font-semibold text-gold" : "text-text-secondary"}`}>{s.fresh ? "New" : s.note}</span>
            </button>
          </li>
        ))}
        {/* The shelf runs on to the wall when a row isn't full. */}
        {Array.from({ length: (3 - (slots.length % 3)) % 3 }, (_, i) => (
          <li key={i} aria-hidden className="flex flex-col">
            <span className="mx-auto block aspect-[100/120] w-[74%] max-w-[112px]" />
            <span className="block h-2 w-full border-t border-hairline-strong bg-surface-raised" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Detail({ slot, onClose }: { slot: Slot; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        // The close button is the only control in the sheet.
        e.preventDefault();
        close.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      before?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={slot.name}>
      <button type="button" tabIndex={-1} aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-in relative max-h-[90dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[var(--radius-lg)] border-t border-hairline-strong bg-surface px-5 pt-3 text-center" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto mb-6 h-1 w-9 rounded-full bg-hairline-strong" />
        <TrophyArt id={slot.id} won={slot.won} className="mx-auto block w-[168px]" />
        <h2 className="mt-6 text-heading font-semibold">{slot.name}</h2>
        <p className="mx-auto mt-1 max-w-[320px] text-body text-text-secondary">{slot.how}</p>
        {slot.won ? (
          <p className="mx-auto mt-4 max-w-[320px] text-body font-semibold text-gold">Won {slot.dates.join(" · ")}</p>
        ) : slot.progress ? (
          <div className="mx-auto mt-5 max-w-[260px]">
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-raised">
              <div className="h-full rounded-full bg-text" style={{ width: `${(slot.progress.value / slot.progress.goal) * 100}%` }} />
            </div>
            <p className="tabular mt-2 text-caption text-text-secondary">
              {slot.progress.value} of {slot.progress.goal}
            </p>
          </div>
        ) : (
          <p className="mt-4 text-body font-semibold text-text-secondary">Not won yet</p>
        )}
        <button ref={close} type="button" onClick={onClose} className="pressable mt-7 h-12 w-full rounded-full border border-hairline-strong text-body font-semibold">
          Close
        </button>
      </div>
    </div>
  );
}
