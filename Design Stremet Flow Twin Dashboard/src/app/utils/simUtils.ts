/**
 * Shared simulation utilities used by live chart components
 * and detail panels.
 */

/**
 * Returns a realistic variation magnitude for a given base value.
 * Larger bases produce proportionally larger (but still small) drifts.
 */
export function calcVariation(base: number): number {
  const abs = Math.abs(base);
  if (abs === 0)  return 0.05;
  if (abs < 1)    return Math.max(0.02, abs * 0.09);
  if (abs < 10)   return 0.5;
  if (abs < 100)  return abs >= 96 ? 0.8 : 2.5;
  if (abs < 1000) return 10;
  return Math.max(8, Math.round(abs * 0.005));
}

/**
 * Produces the next simulated value using a bounded random walk
 * with gentle mean-reversion toward `base`.
 */
export function nextSimVal(
  current: number,
  base: number,
  v: number,
  decimals: number
): number {
  const delta   = (Math.random() - 0.47) * v * 1.3;
  const pull    = (base - current) * 0.18;
  const raw     = current + delta + pull;
  const lo      = base - v * 1.8;
  const hi      = base + v * 1.8;
  const clamped = Math.max(lo, Math.min(hi, raw));
  return decimals === 0
    ? Math.round(clamped)
    : parseFloat(clamped.toFixed(decimals));
}

/** Advance a "HH:MM" string by `minutes`. */
export function addMinutes(timeStr: string, minutes: number): string {
  const [h, m] = timeStr.split(':').map(Number);
  const total  = h * 60 + m + minutes;
  const hh     = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const mm     = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
