import { connection } from "next/server";

/** The current time, read at request time (never baked into a prerendered page). */
export async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}
