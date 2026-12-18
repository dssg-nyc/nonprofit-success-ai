/**
 * Geometry for the quest trail (#90). The trail is drawn in a 1000-unit-wide SVG with one
 * row per step; checkpoints alternate sides so the path winds. Every segment has the same
 * shape, so checkpoint i sits at exactly i / (n − 1) of the path, and the avatar's position
 * can be computed without measuring the DOM.
 */

export const TRAIL_WIDTH = 1000;

export interface TrailLayout {
  rowHeight: number;
  /** Checkpoint x positions, as fractions of the width, alternating. */
  xs: readonly [number, number];
}

/** Space voyage: a winding orbit; on desktop the planets alternate sides. */
export const DESKTOP_LAYOUT: TrailLayout = { rowHeight: 250, xs: [0.3, 0.7] };
export const MOBILE_LAYOUT: TrailLayout = { rowHeight: 270, xs: [0.09, 0.17] };
/** Neon subway (#91): one straight line down the left, stations to its right. */
export const SUBWAY_DESKTOP_LAYOUT: TrailLayout = { rowHeight: 200, xs: [0.07, 0.07] };
export const SUBWAY_MOBILE_LAYOUT: TrailLayout = { rowHeight: 230, xs: [0.1, 0.1] };

export function layoutFor(theme: 'subway' | 'space', desktop: boolean): TrailLayout {
  if (theme === 'subway') return desktop ? SUBWAY_DESKTOP_LAYOUT : SUBWAY_MOBILE_LAYOUT;
  return desktop ? DESKTOP_LAYOUT : MOBILE_LAYOUT;
}

export interface Point {
  x: number;
  y: number;
}

export function checkpoint(i: number, layout: TrailLayout): Point {
  return { x: layout.xs[i % 2] * TRAIL_WIDTH, y: i * layout.rowHeight + layout.rowHeight / 2 };
}

export function trailHeight(n: number, layout: TrailLayout): number {
  return n * layout.rowHeight;
}

/** The SVG path through every checkpoint, one cubic curve per segment. */
export function trailPath(n: number, layout: TrailLayout): string {
  if (n === 0) return '';
  const p0 = checkpoint(0, layout);
  let d = `M ${p0.x} ${p0.y}`;
  for (let i = 1; i < n; i++) {
    const a = checkpoint(i - 1, layout);
    const b = checkpoint(i, layout);
    const h = layout.rowHeight / 2;
    d += ` C ${a.x} ${a.y + h}, ${b.x} ${b.y - h}, ${b.x} ${b.y}`;
  }
  return d;
}

/** The point at fraction f (0–1) of the trail, on the same curves as trailPath. */
export function pointAt(f: number, n: number, layout: TrailLayout): Point {
  if (n <= 1) return checkpoint(0, layout);
  const clamped = Math.min(1, Math.max(0, f));
  const span = clamped * (n - 1);
  const seg = Math.min(n - 2, Math.floor(span));
  const t = span - seg;
  const a = checkpoint(seg, layout);
  const b = checkpoint(seg + 1, layout);
  const h = layout.rowHeight / 2;
  const c1 = { x: a.x, y: a.y + h };
  const c2 = { x: b.x, y: b.y - h };
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

/**
 * Map scroll progress through the trail container (0 at its top, 1 at its bottom) to a
 * fraction of the path, which starts half a row down and ends half a row up.
 */
export function pathFractionFromScroll(progress: number, n: number, layout: TrailLayout): number {
  if (n <= 1) return 1;
  const H = trailHeight(n, layout);
  const f = (progress * H - layout.rowHeight / 2) / ((n - 1) * layout.rowHeight);
  return Math.min(1, Math.max(0, f));
}

/** The fraction of the path at the current step: where the avatar stops. */
export function currentFraction(currentIndex: number, n: number): number {
  if (n <= 1 || currentIndex < 0) return 1;
  return currentIndex / (n - 1);
}
