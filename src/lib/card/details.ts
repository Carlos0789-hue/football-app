export interface CardDetails {
  shirtName: string;
  shirtNumber: number;
  teamName: string;
}

export const SHIRT_NAME_MAX = 12;
export const TEAM_NAME_MIN = 3;
export const TEAM_NAME_MAX = 24;

const SHIRT_NAME = /^\p{L}[\p{L} .'’-]*$/u;
const TEAM_NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'’&-]*$/u;

const tidy = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ");
const length = (s: string) => [...s].length;

export function checkTeamName(input: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = tidy(String(input ?? ""));
  if (length(name) < TEAM_NAME_MIN || length(name) > TEAM_NAME_MAX || !TEAM_NAME.test(name))
    return { ok: false, error: `A team name needs ${TEAM_NAME_MIN} to ${TEAM_NAME_MAX} letters or numbers.` };
  return { ok: true, name };
}

/** Cleans up what a player typed, or says what to fix. */
export function checkDetails(input: CardDetails): { ok: true; details: CardDetails } | { ok: false; error: string } {
  const shirtName = tidy(String(input.shirtName ?? ""));
  const team = checkTeamName(input.teamName);
  const shirtNumber = input.shirtNumber;
  if (!shirtName || length(shirtName) > SHIRT_NAME_MAX || !SHIRT_NAME.test(shirtName)) return { ok: false, error: `Enter a name for your shirt, up to ${SHIRT_NAME_MAX} letters.` };
  if (!Number.isInteger(shirtNumber) || shirtNumber < 1 || shirtNumber > 99) return { ok: false, error: "Pick a shirt number from 1 to 99." };
  if (!team.ok) return team;
  return { ok: true, details: { shirtName, shirtNumber, teamName: team.name } };
}
