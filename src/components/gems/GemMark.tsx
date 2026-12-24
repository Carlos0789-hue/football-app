/** Futero gem: a cut stone in plain lines. White like the coin mark, gold stays for earned things. */
export function GemMark({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M4.6 2.2h6.8L14.6 6 8 14 1.4 6Z" />
      <path d="M1.4 6h13.2M4.6 2.2 5.8 6 8 14l2.2-8 1.2-3.8" strokeWidth="1.1" />
    </svg>
  );
}

export function GemPrice({ value, size = 13, className = "" }: { value: number; size?: number; className?: string }) {
  return (
    <span className={`tabular inline-flex items-center gap-1 ${className}`}>
      <GemMark size={size} />
      {value.toLocaleString("en-GB")}
      <span className="sr-only"> gems</span>
    </span>
  );
}
