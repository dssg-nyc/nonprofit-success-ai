import { describe, expect, it } from 'vitest';
import {
  DESKTOP_LAYOUT as L,
  checkpoint,
  currentFraction,
  pathFractionFromScroll,
  pointAt,
  trailHeight,
  trailPath,
} from '../trailGeometry';

describe('trail geometry', () => {
  it('alternates checkpoints left and right, one row apart', () => {
    expect(checkpoint(0, L)).toEqual({ x: 300, y: 125 });
    expect(checkpoint(1, L)).toEqual({ x: 700, y: 375 });
    expect(trailHeight(6, L)).toBe(1500);
  });

  it('draws one curve per segment', () => {
    expect(trailPath(6, L).match(/C/g)).toHaveLength(5);
    expect(trailPath(0, L)).toBe('');
  });

  it('puts checkpoint i at fraction i/(n-1) of the path', () => {
    for (let i = 0; i < 6; i++) {
      const p = pointAt(i / 5, 6, L);
      expect(p.x).toBeCloseTo(checkpoint(i, L).x);
      expect(p.y).toBeCloseTo(checkpoint(i, L).y);
    }
  });

  it('maps scroll to path fraction and clamps', () => {
    expect(pathFractionFromScroll(0, 6, L)).toBe(0);
    expect(pathFractionFromScroll(1, 6, L)).toBe(1);
    expect(pathFractionFromScroll(0.5, 6, L)).toBeCloseTo(0.5);
    expect(currentFraction(3, 6)).toBeCloseTo(0.6);
    expect(currentFraction(-1, 6)).toBe(1);
  });
});
