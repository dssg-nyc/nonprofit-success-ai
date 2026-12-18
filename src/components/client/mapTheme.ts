/**
 * Journey map themes (#91). Both share the neon, 80s-arcade look in Data Diplomats colours;
 * the theme changes the map's shape, its names for a stage, what travels with you and the
 * sound pack. The six stages, quests and progress are the same in every theme.
 *
 * The choice is remembered per member on this device (localStorage, keyed by user id).
 */

export type MapTheme = 'subway' | 'space';

export const DEFAULT_MAP_THEME: MapTheme = 'subway';

export interface MapThemeInfo {
  id: MapTheme;
  label: string;
  blurb: string;
  /** What one stage is called on the map: "Stop 3", "Planet 3". */
  stageNoun: string;
  /** Tag on the current stage. */
  hereTag: string;
  /** Tag on a finished stage. */
  doneTag: string;
  /** Tag on a stage still ahead. */
  aheadTag: string;
  /** Small heading above the hero title. */
  kicker: string;
  /** The verb for moving down the map, used in the scroll cue. */
  travel: string;
}

export const MAP_THEMES: readonly MapThemeInfo[] = [
  {
    id: 'subway',
    label: 'Neon subway',
    blurb: 'Ride the Pro Bono Line, stop by stop.',
    stageNoun: 'Stop',
    hereTag: 'You are here',
    doneTag: 'Cleared',
    aheadTag: 'Next train',
    kicker: 'Pro Bono Line',
    travel: 'Scroll to ride',
  },
  {
    id: 'space',
    label: 'Space voyage',
    blurb: 'Hop from planet to planet on your mission.',
    stageNoun: 'Planet',
    hereTag: 'In orbit',
    doneTag: 'Landed',
    aheadTag: 'Uncharted',
    kicker: 'Mission log',
    travel: 'Scroll to launch',
  },
];

export function mapThemeInfo(theme: MapTheme): MapThemeInfo {
  return MAP_THEMES.find((t) => t.id === theme) ?? MAP_THEMES[0];
}

export function isMapTheme(value: unknown): value is MapTheme {
  return value === 'subway' || value === 'space';
}

/** A stored value, or the default when it is missing or unknown. */
export function parseMapTheme(raw: string | null | undefined): MapTheme {
  return isMapTheme(raw) ? raw : DEFAULT_MAP_THEME;
}

export function mapThemeKey(userId: string): string {
  return `dssg.journeyMap.v1.${userId}`;
}

export function loadMapTheme(userId: string): MapTheme {
  try {
    return parseMapTheme(window.localStorage.getItem(mapThemeKey(userId)));
  } catch {
    return DEFAULT_MAP_THEME;
  }
}

export function saveMapTheme(userId: string, theme: MapTheme) {
  try {
    window.localStorage.setItem(mapThemeKey(userId), theme);
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}
