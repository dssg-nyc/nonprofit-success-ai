import { describe, expect, it } from 'vitest';
import { radarPoint, radarPolygon, scoreFraction } from '../radar';

describe('radarPoint', () => {
  it('puts the first axis straight up', () => {
    expect(radarPoint(0, 5, 1, 100, 120)).toEqual({ x: 120, y: 20 });
  });

  it('puts every axis at the centre for a zero fraction', () => {
    expect(radarPoint(3, 5, 0, 100, 120)).toEqual({ x: 120, y: 120 });
  });
});

describe('scoreFraction', () => {
  it('scales 1-3 to thirds', () => {
    expect(scoreFraction(3)).toBe(1);
    expect(scoreFraction(1)).toBeCloseTo(1 / 3);
  });

  it('clamps out-of-range and non-numeric scores', () => {
    expect(scoreFraction(7)).toBe(1);
    expect(scoreFraction(-2)).toBe(0);
    expect(scoreFraction(Number.NaN)).toBe(0);
  });
});

describe('radarPolygon', () => {
  it('draws one point per score', () => {
    const points = radarPolygon([3, 3, 3, 3, 3], 100, 120).split(' ');
    expect(points).toHaveLength(5);
    expect(points[0]).toBe('120,20');
  });
});
