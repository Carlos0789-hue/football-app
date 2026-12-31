"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Times show in the viewer's own time zone. The server has no idea where the
 * viewer is, so the first render shows a neutral placeholder of the same width.
 */
export function LocalTime({ ms, format }: { ms: number; format: "time" | "day" | "dayTime" | "short" }) {
  const client = useSyncExternalStore(subscribe, () => true, () => false);
  if (!client) return <span className="tabular opacity-0">00:00</span>;
  const d = new Date(ms);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = dayLabel(d);
  if (format === "short") return <span className="tabular">{`${day.split(" ")[0].replace(",", "")}, ${time}`}</span>;
  return <span className="tabular">{format === "time" ? time : format === "day" ? day : `${day} · ${time}`}</span>;
}

export function dayLabel(d: Date): string {
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(d) - start(today)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
