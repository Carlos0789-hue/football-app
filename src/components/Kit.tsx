import type { Club } from "@/lib/data/competitions";

/** A plain shirt in club colours. Deliberately generic: no crest, no real kit design. */
export function Kit({ club, size = 32 }: { club: Pick<Club, "name" | "colors">; size?: number }) {
  const [main, trim] = club.colors;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={club.name}>
      <path
        d="M11 4.5 6 6.8 2.5 12.5l4 2.6 2-2.3V28h15V12.8l2 2.3 4-2.6L26 6.8 21 4.5c-.6 1.8-2.6 3-5 3s-4.4-1.2-5-3Z"
        fill={main}
        stroke="rgb(255 255 255 / 0.18)"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path d="M11 4.5c.6 1.8 2.6 3 5 3s4.4-1.2 5-3" fill="none" stroke={trim} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
