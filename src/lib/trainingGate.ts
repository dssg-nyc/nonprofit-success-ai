// Who gets into the training path (#124): on for the official portal and the test site. The role
// comes from the enrollment (my_training_role in 0017_training); a preview, for staff
// and on the test site and in local work, can set it to show sample data.
//
// Kept apart from training.ts because App loads this on every visit, and that file brings the
// four weeks of lesson text with it.

import { PRODUCTION_HOST, TEST_HOST } from './loginIntent';

export type TrainingRole = 'fellow' | 'associate';

/**
 * On for the official portal and the test deployment (migration 0017 is on their database), or
 * where VITE_TRAINING_ENABLED is 'true'. Setting it to 'false' turns it off everywhere. Being on
 * admits no one by itself: a learner also needs an invite from staff, and agrees to the notice.
 */
export function trainingEnabled(
  flag: string | undefined = import.meta.env?.VITE_TRAINING_ENABLED,
  host: string | undefined = globalThis.location?.hostname,
): boolean {
  if (flag === 'false') return false;
  return flag === 'true' || host === TEST_HOST || host === PRODUCTION_HOST;
}

/** The role named by a preview query, e.g. ?preview=fellow. On the official portal only staff may use it: App passes `allowed` for them. */
export function trainingPreviewRole(
  search: string,
  allowed: boolean = !!import.meta.env?.DEV || globalThis.location?.hostname === TEST_HOST,
): TrainingRole | null {
  if (!allowed) return null;
  const value = new URLSearchParams(search).get('preview');
  return value === 'fellow' || value === 'associate' ? value : null;
}

/**
 * The role to keep after asking for it. A failed lookup must not send a learner to the client
 * journey: it keeps what this account already had, or says 'unknown' so the page can offer a retry.
 */
export function trainingRoleAfter(answer: { data: string | null; error: { code?: string } | null }, before: string | null): string | null {
  // PGRST202: the training functions are not in this database, so nobody is enrolled.
  if (!answer.error || answer.error.code === 'PGRST202') return answer.data ?? null;
  return before ?? 'unknown';
}
