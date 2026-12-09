import { describe, expect, it } from 'vitest';
import { TRACKS } from '../content';
import { ES_TRACKS } from '../i18n/es';
import { localize } from '../i18n/localize';

describe('Spanish lessons (#82)', () => {
  it('translates only real tracks and lessons, with every part filled and lists the same length', () => {
    for (const [trackId, t] of Object.entries(ES_TRACKS)) {
      const track = TRACKS.find((x) => x.id === trackId);
      expect(track, trackId).toBeDefined();
      for (const [lessonId, l] of Object.entries(t.lessons)) {
        const lesson = track!.lessons.find((x) => x.id === lessonId);
        expect(lesson, lessonId).toBeDefined();
        expect(l.watch.steps.length, lessonId).toBe(lesson!.watch.steps.length);
        expect(l.applyIt.length, lessonId).toBe(lesson!.applyIt.length);
        expect(l.checkIt.length, lessonId).toBe(lesson!.checkIt.length);
        for (const s of [l.title, l.why, l.tryIt.prompt, l.tryIt.exampleOutput, l.reflect]) expect(s.trim()).not.toBe('');
      }
    }
  });

  it('covers the whole required track', () => {
    const f = TRACKS[0];
    expect(Object.keys(ES_TRACKS[f.id].lessons).sort()).toEqual(f.lessons.map((l) => l.id).sort());
  });

  it('keeps ids and minutes, and falls back to English when untranslated', () => {
    const f = TRACKS[0];
    const es = localize(f, f.lessons[0], 'es');
    expect(es.lesson.id).toBe(f.lessons[0].id);
    expect(es.lesson.minutes).toBe(f.lessons[0].minutes);
    expect(es.lesson.title).not.toBe(f.lessons[0].title);
    expect(es.reviewed).toBe(false);
    const gw = TRACKS.find((t) => t.id === 'grant-writing')!;
    expect(localize(gw, gw.lessons[0], 'es').lesson).toBe(gw.lessons[0]);
  });
});
