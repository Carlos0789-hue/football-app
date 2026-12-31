/**
 * Hides slurs and threats in chat, clan names and notices before anyone sees them. Normal swearing is allowed:
 * everyone here is an adult. English, Spanish and German for now; what gets through can be reported.
 */
const WORDS = [
  "nigg(?:er|a)s?", "fagg?ots?", "kikes?", "chinks?", "spics?", "wetbacks?", "pakis?", "trann(?:y|ies)", "retards?",
  "maric(?:on|ones|as?)", "sudacas?", "moromierda", "negratas?",
  "neger", "kanaken?", "schwuchteln?", "judensau", "zigeuner",
  "kys", "kill yourself", "matate", "bring dich um", "heil hitler", "sieg heil",
];
const LOOKALIKE: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };
const PATTERN = new RegExp(`(?<![\\p{L}\\p{N}])(?:${WORDS.join("|")})(?![\\p{L}\\p{N}])`, "giu");

/** Same length as the input, so positions match: accents off, 4 -> a, 1 -> i and so on. */
const plain = (text: string) => [...text].map((c) => LOOKALIKE[c] ?? (c.length === 1 ? c.normalize("NFD")[0] : "  ")).join("");

export const isClean = (text: string) => plain(text).search(PATTERN) === -1;

export function clean(text: string): string {
  let out = text;
  for (const m of plain(text).matchAll(PATTERN)) out = out.slice(0, m.index) + "*".repeat(m[0].length) + out.slice(m.index + m[0].length);
  return out;
}
