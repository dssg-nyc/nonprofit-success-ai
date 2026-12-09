import type { Lesson, Track } from '../types';
import { ES_TRACKS } from './es';
import type { Lang } from './types';

/** Lesson-page labels, per language. Only the lesson page is translated so far. */
export const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    why: 'Why it matters',
    watch: 'Watch',
    tryIt: 'Try it',
    applyIt: 'Apply it to your work',
    checkIt: 'Check it before it goes out',
    reflect: 'Reflect',
    draft: '',
  },
  es: {
    why: 'Por qué importa',
    watch: 'Vea cómo',
    tryIt: 'Pruébelo',
    applyIt: 'Aplíquelo a su trabajo',
    checkIt: 'Revíselo antes de enviarlo',
    reflect: 'Reflexione',
    draft: 'Traducción en revisión: si algo no está claro, consulte la versión en inglés.',
  },
};

export function hasTranslation(trackId: string, lessonId: string, lang: Lang): boolean {
  return lang === 'en' || Boolean(ES_TRACKS[trackId]?.lessons[lessonId]);
}

/** The lesson and track in `lang`, falling back to English for anything not translated. */
export function localize(track: Track, lesson: Lesson, lang: Lang): { track: Track; lesson: Lesson; reviewed: boolean } {
  const t = lang === 'es' ? ES_TRACKS[track.id] : undefined;
  const l = t?.lessons[lesson.id];
  if (!t || !l) return { track, lesson, reviewed: true };
  return {
    track: { ...track, title: t.title, summary: t.summary },
    lesson: { ...lesson, ...l, watch: { ...lesson.watch, steps: l.watch.steps } },
    reviewed: t.reviewed,
  };
}

const KEY = 'learn.lang';
export function readLang(): Lang {
  try {
    return localStorage.getItem(KEY) === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
}
export function writeLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
}
