/** The back of a shirt in our own designs: no crests, no real kits. */
const PATTERNS: Record<string, string> = {
  hoops: "M0 40H200V56H0ZM0 78H200V94H0ZM0 116H200V132H0ZM0 154H200V170H0Z",
  sash: "M30 10L74 10L176 190L126 190Z",
  chevron: "M36 70L100 118L164 70V96L100 144L36 96ZM36 112L100 160L164 112V120L100 168L36 120Z",
  pin: [50, 66, 82, 98, 114, 130, 146].map((x) => `M${x} 0h4V190h-4Z`).join(""),
  shards: "M0 120L70 60L58 190H0ZM200 20L118 190H200ZM150 0L112 36L200 60Z",
};
const SHIRT = "M72 14Q100 26 128 14L160 25Q172 30 178 43L196 84L167 98L156 77L157 181Q100 189 43 181L44 77L33 98L4 84L22 43Q28 30 40 25Z";

export interface JerseyProps {
  main: string;
  trim: string;
  ink: string;
  /** Edge light, usually the rank's colour. */
  rim?: string;
  pattern: string;
  name?: string;
  number?: number;
}

export function Jersey({ main, trim, ink, rim = "#c9ced6", pattern, name, number }: JerseyProps) {
  const label = (name ?? "").toUpperCase();
  return (
    <svg viewBox="0 0 200 190" className="block w-full font-display" aria-hidden>
      <defs>
        <clipPath id="futero-shirt">
          <path d={SHIRT} />
        </clipPath>
      </defs>
      <g clipPath="url(#futero-shirt)">
        <rect width="200" height="190" fill={main} />
        {PATTERNS[pattern] && <path d={PATTERNS[pattern]} fill={trim} />}
        <path d="M7 78L36 92L33 98L4 84ZM193 78L164 92L167 98L196 84Z" fill={trim} />
        <path d="M156 77L148 48L142 100Q146 150 136 186L160 186ZM44 77L52 48L50 96L46 130Z" fill="#000" opacity="0.3" />
        <path d="M22 43Q28 30 40 25L60 18Q40 40 44 77L33 98L4 84ZM160 25Q172 30 178 43L196 84L190 87L166 46Q158 32 140 18Z" fill="#fff" opacity="0.07" />
        <path d="M40 25L72 14Q100 26 128 14L160 25L128 21Q100 33 72 21Z" fill="#fff" opacity="0.14" />
      </g>
      <path d="M71 15Q100 30 129 15" fill="none" stroke={trim} strokeWidth="4" strokeLinecap="round" />
      <path d={SHIRT} fill="none" stroke={rim} strokeWidth="1.6" strokeLinejoin="round" opacity="0.8" />
      <g textAnchor="middle" fill={ink} stroke={main} strokeLinejoin="round" paintOrder="stroke">
        {label && (
          <text x="100" y="58" fontSize={label.length > 10 ? 17 : label.length > 8 ? 19 : 22} fontWeight="700" letterSpacing="0.5" strokeWidth="5" style={{ fontStretch: "75%" }}>
            {label}
          </text>
        )}
        {number !== undefined && (
          <text x="100" y="134" fontSize="80" fontWeight="800" strokeWidth="8" style={{ fontStretch: "88%" }}>
            {number}
          </text>
        )}
      </g>
    </svg>
  );
}
