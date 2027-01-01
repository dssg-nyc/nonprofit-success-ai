/**
 * The monthly in-portal survey (#108). Answers and skips are rows in
 * public.feedback_responses (0015_feedback); supabase/README.md says how to read them.
 */

export type FeedbackRole = 'volunteer' | 'nonprofit' | 'diplomat';

/** True for an active Fellow or Associate who is not staff. */
export function isLearner(role: string | null, training: string | null): boolean {
  return role !== 'admin' && (training === 'fellow' || training === 'associate');
}

/**
 * Who this person answers as, or null to not ask them: a former learner, or anyone whose role
 * could not be read, must never be filed as a nonprofit (#157).
 */
export function feedbackRole(role: 'admin' | 'client' | null, isVolunteer: boolean, training: string | null): FeedbackRole | null {
  if (isLearner(role, training)) return 'diplomat';
  if (isVolunteer) return 'volunteer';
  if (role === 'admin') return 'diplomat';
  // 'ended' or 'unknown' from my_training_role, or no portal role at all.
  return role === 'client' && !training ? 'nonprofit' : null;
}

/** First day of the current month in New York, the same value the database stamps. */
export function feedbackMonth(now: Date): string {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
  }).format(now);
  return `${day.slice(0, 7)}-01`;
}

const SHOWN_KEY = 'dssg_feedback_shown';

/** So a survey left unanswered is not put in front of the same person again this month. */
export function shownThisMonth(uid: string, month: string): boolean {
  try {
    return localStorage.getItem(SHOWN_KEY) === `${uid}:${month}`;
  } catch {
    return false;
  }
}

export function markShown(uid: string, month: string): void {
  try {
    localStorage.setItem(SHOWN_KEY, `${uid}:${month}`);
  } catch {
    // Storage blocked: an answer or a skip still stops it for the month.
  }
}
