/**
 * Learning Hub content (#82, phase 1): the tracks and lessons /learn shows.
 *
 * The registry: one file per track under tracks/, shapes in types.ts. Typed data, not Markdown: every lesson has the same six parts (why it matters, watch,
 * try it, apply it, check it, reflect), and the type makes a missing part a build error
 * rather than a blank section. Plain strings only — nothing here is rendered as HTML.
 *
 * Content rules (checked in __tests__/content.test.ts):
 * - Lessons start from a nonprofit task, not a tool.
 * - Every lesson says what must never be pasted into an AI tool, or inherits that from
 *   AI Foundations, and lists what a person checks before anything goes out.
 * - Example prompts use made-up organizations, never real people or donors.
 */

import type { Lesson, Track } from './types';
import { aiFoundations } from './tracks/aiFoundations';
import { crmDonorData } from './tracks/crmDonorData';
import { googleSheets } from './tracks/googleSheets';
import { googleWorkspace } from './tracks/googleWorkspace';
import { grantWriting } from './tracks/grantWriting';
import { endowmentMajorGifts } from './tracks/endowmentMajorGifts';
import { grantSearch } from './tracks/grantSearch';
import { operationsPrograms } from './tracks/operationsPrograms';
import { presentations } from './tracks/presentations';
import { volunteerEngagement } from './tracks/volunteerEngagement';

export type { Lesson, Track } from './types';

export const TRACKS: readonly Track[] = [
  aiFoundations,
  grantWriting,
  googleSheets,
  googleWorkspace,
  crmDonorData,
  volunteerEngagement,
  grantSearch,
  endowmentMajorGifts,
  presentations,
  operationsPrograms,
];


export function findLesson(trackId: string, lessonId: string): { track: Track; lesson: Lesson; index: number } | null {
  const track = TRACKS.find((t) => t.id === trackId);
  if (!track) return null;
  const index = track.lessons.findIndex((l) => l.id === lessonId);
  if (index === -1) return null;
  return { track, lesson: track.lessons[index], index };
}
