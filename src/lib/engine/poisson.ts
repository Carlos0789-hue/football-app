/**
 * Goal model: independent Poisson goals per team with a Dixon-Coles
 * correction for low scores (draws like 0-0 and 1-1 are slightly more common
 * than plain Poisson predicts).
 */

export const MAX_GOALS = 10;

/** Probability mass function of a Poisson distribution. */
export function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) p *= lambda / i;
  return p;
}

/** Dixon-Coles adjustment factor for the four low scores. */
function dcTau(h: number, a: number, lh: number, la: number, rho: number): number {
  if (h === 0 && a === 0) return 1 - lh * la * rho;
  if (h === 0 && a === 1) return 1 + lh * rho;
  if (h === 1 && a === 0) return 1 + la * rho;
  if (h === 1 && a === 1) return 1 - rho;
  return 1;
}

/**
 * Matrix m[h][a] = probability of exactly h more home goals and a more away goals.
 * Normalised so the cells sum to 1.
 */
export function scoreMatrix(lambdaHome: number, lambdaAway: number, rho = -0.06): number[][] {
  const m: number[][] = [];
  let total = 0;
  for (let h = 0; h <= MAX_GOALS; h++) {
    m.push([]);
    for (let a = 0; a <= MAX_GOALS; a++) {
      const p =
        poissonPmf(h, lambdaHome) * poissonPmf(a, lambdaAway) * dcTau(h, a, lambdaHome, lambdaAway, rho);
      const v = Math.max(0, p);
      m[h].push(v);
      total += v;
    }
  }
  for (let h = 0; h <= MAX_GOALS; h++) for (let a = 0; a <= MAX_GOALS; a++) m[h][a] /= total;
  return m;
}

/** Sum the matrix over all final scores matching a predicate. */
export function probWhere(
  m: number[][],
  base: { home: number; away: number },
  pred: (home: number, away: number) => boolean,
): number {
  let p = 0;
  for (let h = 0; h <= MAX_GOALS; h++)
    for (let a = 0; a <= MAX_GOALS; a++) if (pred(base.home + h, base.away + a)) p += m[h][a];
  return p;
}
