import { describe, expect, it } from 'vitest';
import { DEFAULT_MAP_THEME, MAP_THEMES, isMapTheme, mapThemeInfo, mapThemeKey, parseMapTheme } from '../mapTheme';

describe('journey map themes (#91)', () => {
  it('defaults to the neon subway', () => {
    expect(DEFAULT_MAP_THEME).toBe('subway');
    expect(MAP_THEMES[0].id).toBe('subway');
  });

  it('offers the subway and the space voyage, with their own words', () => {
    expect(MAP_THEMES.map((t) => t.id)).toEqual(['subway', 'space']);
    expect(mapThemeInfo('subway').stageNoun).toBe('Stop');
    expect(mapThemeInfo('space').stageNoun).toBe('Planet');
  });

  it('reads a stored choice, falling back to the default for anything else', () => {
    expect(parseMapTheme('space')).toBe('space');
    expect(parseMapTheme('subway')).toBe('subway');
    expect(parseMapTheme(null)).toBe('subway');
    expect(parseMapTheme('neon')).toBe('subway');
    expect(isMapTheme('trail')).toBe(false);
  });

  it('remembers the choice per member', () => {
    expect(mapThemeKey('u1')).not.toBe(mapThemeKey('u2'));
  });
});
