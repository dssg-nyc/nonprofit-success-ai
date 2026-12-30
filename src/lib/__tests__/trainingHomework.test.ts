import { describe, expect, it } from 'vitest';
import { openSection, trainingSections } from '../training';
import { TRAINING_WEEKS } from '../trainingContent';
import { EXTRA_LECTURES, HOMEWORK, READING_HEADINGS } from '../trainingHomework';
import { tourStops } from '../trainingTour';
import { WORKSHOPS } from '../trainingWorkshops';

describe('workshop homework', () => {
  it('keeps the dates and page ranges staff set', () => {
    expect(HOMEWORK.map((h) => [WORKSHOPS[h.workshop - 1].sunday, h.pages.from, h.pages.to])).toEqual([['Sunday, Feb 14', 1, 14], ['Sunday, Feb 21', 15, 29], ['Sunday, Feb 28', 30, 41]]);
  });
  it('splits the lectures at 10, and gives the strategy workshop none', () => {
    const numbered = (i: number) => HOMEWORK[i].videos.filter((v) => v.label.startsWith('Lecture')).map((v) => v.label);
    expect(numbered(0)).toHaveLength(10);
    expect(numbered(1)[0]).toBe('Lecture 11');
    expect(numbered(1)).toHaveLength(5);
    expect(HOMEWORK[2].videos).toEqual([]);
    const ids = HOMEWORK.flatMap((h) => h.videos.map((v) => v.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('has a handbook heading for every weekly reading', () => {
    for (const reading of TRAINING_WEEKS.flatMap((w) => w.readings)) expect(READING_HEADINGS[reading.title]).toMatch(/^h\./);
  });
});

describe('tour guide', () => {
  it('stops at every section a role can open, once, and nowhere it cannot', () => {
    for (const role of ['fellow', 'associate'] as const) {
      const stops = tourStops(role).map((s) => s.section);
      const menu = trainingSections(role).flatMap((g) => g.items.map((s) => s.id));
      expect(stops).toEqual([...menu, 'network', 'profile']);
      for (const s of stops) expect(openSection(role, s === 'home' ? undefined : s)).toBe(s);
    }
    expect(tourStops('associate').map((s) => s.section)).not.toContain('squad');
  });

  it('lists the 14 lectures of the Harvard course as extras, each once', () => {
    expect(EXTRA_LECTURES).toHaveLength(14);
    expect(new Set(EXTRA_LECTURES.map((v) => v.id)).size).toBe(14);
    for (const v of EXTRA_LECTURES) expect(v.id).toMatch(/^[\w-]{11}$/);
  });
});
