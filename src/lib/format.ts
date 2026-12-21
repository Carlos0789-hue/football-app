/** 12,500 → "12,500" with a narrow space in long numbers kept off; English grouping. */
export function coins(n: number): string {
  return Math.round(n).toLocaleString("en-GB");
}

export function odds(n: number): string {
  return n.toFixed(2);
}
