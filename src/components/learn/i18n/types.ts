import type { Lesson } from '../types';

/** Translated text for one lesson: every reader-facing part, nothing structural. */
export type LessonText = Pick<Lesson, 'title' | 'why' | 'tryIt' | 'applyIt' | 'checkIt' | 'reflect'> & {
  watch: { steps: string[] };
};

export interface TrackText {
  /** True once a native speaker has reviewed it; until then the page says it is a draft. */
  reviewed: boolean;
  title: string;
  summary: string;
  lessons: Record<string, LessonText>;
}

export type Lang = 'en' | 'es';
