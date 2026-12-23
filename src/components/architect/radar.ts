/**
 * Geometry for the maturity radar: five CSA dimension scores (1-3) to SVG points. Pure, so
 * the shape is unit-tested; `MaturityRadar.tsx` only draws what this returns.
 */

export interface RadarPoint {
  x: number;
  y: number;
}

/** The point for axis `index` of `count`, at `fraction` (0-1) of `radius` from the centre. Axis 0 points up. */
export function radarPoint(index: number, count: number, fraction: number, radius: number, centre: number): RadarPoint {
  const angle = (2 * Math.PI * index) / count - Math.PI / 2;
  return {
    x: round(centre + radius * fraction * Math.cos(angle)),
    y: round(centre + radius * fraction * Math.sin(angle)),
  };
}

/** A score outside 1..max is clamped: a bad row must not draw outside the grid. */
export function scoreFraction(score: number, max = 3): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(max, Math.max(0, score)) / max;
}

/** The `points` attribute of the polygon through every score. */
export function radarPolygon(scores: readonly number[], radius: number, centre: number, max = 3): string {
  return scores
    .map((score, i) => radarPoint(i, scores.length, scoreFraction(score, max), radius, centre))
    .map((p) => `${p.x},${p.y}`)
    .join(' ');
}

const round = (n: number): number => Math.round(n * 100) / 100;
