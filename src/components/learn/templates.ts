import { TRACKS } from './content';
import type { Track } from './types';

/** One copyable prompt, derived from a lesson's "Try it" (#82, phase 2). */
export interface PromptTemplate {
  trackId: string;
  trackTitle: string;
  lessonId: string;
  title: string;
  prompt: string;
}

export function allTemplates(tracks: readonly Track[] = TRACKS): PromptTemplate[] {
  return tracks.flatMap((t) =>
    t.lessons.map((l) => ({ trackId: t.id, trackTitle: t.title, lessonId: l.id, title: l.title, prompt: l.tryIt.prompt })),
  );
}

/** Case-insensitive match on every word of the query, in title, track or prompt; optional track filter. */
export function filterTemplates(templates: PromptTemplate[], query: string, trackId: string | null): PromptTemplate[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return templates.filter((t) => {
    if (trackId && t.trackId !== trackId) return false;
    const hay = `${t.title} ${t.trackTitle} ${t.prompt}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
