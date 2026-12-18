import { describe, expect, it } from 'vitest';
import {
  DESKTOP_LAYOUT as L,
  MOBILE_LAYOUT,
  SUBWAY_DESKTOP_LAYOUT,
  SUBWAY_MOBILE_LAYOUT,
  checkpoint,
  currentFraction,
  layoutFor,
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

describe('map theme layouts (#91)', () => {
  it('picks the subway line or the space orbit for the screen size', () => {
    expect(layoutFor('subway', true)).toBe(SUBWAY_DESKTOP_LAYOUT);
    expect(layoutFor('subway', false)).toBe(SUBWAY_MOBILE_LAYOUT);
    expect(layoutFor('space', true)).toBe(L);
    expect(layoutFor('space', false)).toBe(MOBILE_LAYOUT);
  });

  it('runs the subway as one straight line, so the train stays on it', () => {
    for (const layout of [SUBWAY_DESKTOP_LAYOUT, SUBWAY_MOBILE_LAYOUT]) {
      const x = checkpoint(0, layout).x;
      for (let i = 0; i < 6; i++) expect(checkpoint(i, layout).x).toBe(x);
      for (const f of [0, 0.13, 0.5, 0.77, 1]) expect(pointAt(f, 6, layout).x).toBeCloseTo(x);
    }
  });

  it('parks the train exactly on the current station', () => {
    const f = currentFraction(4, 6);
    expect(pointAt(f, 6, SUBWAY_DESKTOP_LAYOUT)).toEqual(checkpoint(4, SUBWAY_DESKTOP_LAYOUT));
  });
});

