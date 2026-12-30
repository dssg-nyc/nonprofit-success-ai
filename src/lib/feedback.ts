/**
 * The monthly in-portal survey (#108). Answers and skips are rows in
 * public.feedback_responses (0015_feedback); supabase/README.md says how to read them.
 */

export type FeedbackRole = 'volunteer' | 'nonprofit' | 'diplomat';

export function feedbackRole(isAdmin: boolean, isVolunteer: boolean): FeedbackRole {
  if (isVolunteer) return 'volunteer';
  return isAdmin ? 'diplomat' : 'nonprofit';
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
