import type { TrainingSectionId } from './training';
import { TRAINING_WEEKS } from './trainingContent';
import type { TrainingRole } from './trainingGate';
import { openLessons } from './trainingWorkshops';

/**
 * What the training screens know about a learner (#124), shaped exactly like my_training() in
 * 0017_training, plus the pure rules for showing it: what is done, what comes next, what is
 * locked and why. The database enforces the same locks; these only explain them.
 */

export type Attendance = 'present' | 'pending' | 'absent' | 'makeup';

export interface WeekRecord {
  week: number;
  workshop: Attendance | null;
  session: Attendance | null;
  taught_at: string | null;
  done: string[];
  work: { body: string; status: 'submitted' | 'revise' | 'accepted'; feedback: string | null; reviewed_at: string | null } | null;
  quiz: { attempts: number; best: number | null };
}

export interface SquadMember {
  id: string;
  number: number;
  joined: boolean;
  weeks: WeekRecord[];
}

export interface TrainingState {
  role: TrainingRole;
  number: number;
  region: string | null;
  time_zone: string | null;
  windows: string[];
  cohort: { label: string; open_week: number; pass_mark: number; quiz_attempts: number };
  weeks: WeekRecord[];
  completion: { code: string; at: string; score: number } | null;
  help_open: number;
  squad: {
    number: number;
    fellow_number: number | null;
    size: number;
    ready: number;
    sessions: { week: number; starts_at: string | null; taught_at: string | null }[];
    /** The Fellow's own squad. Null for an Associate. */
    members: SquadMember[] | null;
  } | null;
}

export interface QuizResult {
  score: number;
  attempts_left: number;
  results: Record<string, { correct: boolean; hint: string | null }>;
}

export const videoItem = (week: number) => `w${week}-video`;

export interface WeekStep {
  id: 'read' | 'watch' | 'session' | 'teach' | 'make' | 'quiz';
  label: string;
  /** What the "do this next" card says. */
  call: string;
  section: TrainingSectionId;
  done: boolean;
  /** Why it cannot be done yet. */
  locked: string | null;
}

const attended = (r: WeekRecord) => r.session === 'present' || r.session === 'makeup';

export function weekSteps(state: TrainingState, week: number): WeekStep[] {
  const r = state.weeks[week - 1];
  const kit = TRAINING_WEEKS[week - 1];
  const read: WeekStep = {
    id: 'read', label: 'Read', call: `Get ready for ${kit.title}`, section: 'readings', locked: null,
    done: kit.prep.every((q) => r.done.includes(q.id)),
  };
  const watch: WeekStep = { id: 'watch', label: 'Watch', call: 'See the skill done once', section: 'videos', locked: null, done: r.done.includes(videoItem(week)) };
  const make: WeekStep = {
    id: 'make', label: 'Make', section: 'submission', locked: null,
    call: r.work?.status === 'revise' ? 'Use your feedback and send it again' : `Send ${kit.artifact.title.toLowerCase()}`,
    done: !!r.work && r.work.status !== 'revise',
  };
  const quiz: WeekStep = { id: 'quiz', label: 'Quiz', call: 'Take three quick questions', section: 'quiz', locked: null, done: r.quiz.attempts > 0 };

  if (state.role === 'fellow') {
    const taught = !!r.taught_at;
    const teach: WeekStep = {
      id: 'teach', label: 'Teach', call: `Teach ${kit.title} to your squad`, section: 'teach', done: taught,
      locked: taught ? null
        : !state.squad ? 'Opens when staff seat your squad.'
        : r.workshop !== 'present' ? 'Opens when staff confirm you came on Sunday.' : null,
    };
    quiz.locked = quiz.done || taught ? null : 'Opens after you teach this lesson.';
    return [read, watch, teach, make, quiz];
  }
  const session: WeekStep = {
    id: 'session', label: 'Practice', call: 'Join your squad session', section: 'session', done: attended(r),
    locked: attended(r) || state.squad ? null : 'Opens when staff seat you in a squad.',
  };
  quiz.locked = quiz.done || (attended(r) && r.work) ? null : 'Opens after your session and your submission.';
  return [read, watch, session, make, quiz];
}

/** The one thing to do now, or null when the week is finished. */
export function nextStep(steps: readonly WeekStep[]): WeekStep | null {
  return steps.find((s) => !s.done && !s.locked) ?? steps.find((s) => !s.done) ?? null;
}

/**
 * The lesson to start on: the first unfinished one in the open workshop (it can hold two), then
 * the earliest one left unfinished, then the open one.
 */
export function focusWeek(state: TrainingState): number {
  const open = state.cohort.open_week;
  const left = (week: number) => weekSteps(state, week).some((s) => !s.done);
  const current = openLessons(open, open).find(left);
  if (current) return current;
  for (let week = 1; week < open; week += 1) if (left(week)) return week;
  return open;
}

export const BADGES = ['Storyteller', 'Connector', 'Coach', 'Strategist'] as const;

/** A week's badge: every step done and the work accepted. */
export function badgeEarned(state: TrainingState, week: number): boolean {
  return state.weeks[week - 1].work?.status === 'accepted' && weekSteps(state, week).every((s) => s.done);
}

export const quizTotal = (state: TrainingState) => state.weeks.reduce((sum, w) => sum + (w.quiz.best ?? 0), 0);

export interface Seen {
  at: string;
  openWeek: number;
}

/** What changed since the last visit. Only things that really happened. */
export function newsSince(state: TrainingState, seen: Seen | null): { text: string; section: TrainingSectionId; week: number }[] {
  if (!seen) return [];
  const news: ReturnType<typeof newsSince> = [];
  if (state.cohort.open_week > seen.openWeek) {
    const week = state.cohort.open_week;
    news.push({ text: `Lesson ${week} is open: ${TRAINING_WEEKS[week - 1].title}`, section: 'readings', week });
  }
  for (const w of state.weeks) {
    if (w.work?.reviewed_at && w.work.reviewed_at > seen.at) {
      news.push({ text: w.work.status === 'accepted' ? `Your lesson ${w.week} work was accepted` : `You have feedback on lesson ${w.week}`, section: 'submission', week: w.week });
    }
  }
  const waiting = state.squad?.members?.flatMap((m) => m.weeks.filter((w) => w.work?.status === 'submitted').map((w) => w.week)) ?? [];
  if (waiting.length > 0) {
    news.push({ text: `${waiting.length} ${waiting.length === 1 ? 'person is' : 'people are'} waiting for your feedback`, section: 'tasks', week: waiting[0] });
  }
  return news;
}

// --- Actions: one list, sent to the database when live and applied in memory in the preview.
// A ticked item is applied in memory in both, which saves loading everything again. ---

export type TrainingAction =
  | { type: 'item'; item: string; done: boolean }
  | { type: 'work'; week: number; body: string }
  | { type: 'quiz'; week: number; answers: Record<string, number> }
  | { type: 'schedule'; week: number; startsAt: string }
  | { type: 'teach'; week: number; present: string[] }
  | { type: 'session'; id: string; week: number; state: Attendance }
  | { type: 'review'; id: string; week: number; accept: boolean; feedback: string }
  | { type: 'availability'; region: string; timeZone: string; windows: string[] }
  | { type: 'help'; topic: string; note: string };

/** The same action, applied in memory. Nothing here is saved or graded. */
export function applyInMemory(state: TrainingState, action: TrainingAction, now: string): TrainingState {
  const mine = (week: number, change: (r: WeekRecord) => WeekRecord): TrainingState => ({
    ...state,
    weeks: state.weeks.map((r) => (r.week === week ? change(r) : r)),
  });
  const theirs = (week: number, change: (r: WeekRecord, m: SquadMember) => WeekRecord): TrainingState['squad'] =>
    state.squad && {
      ...state.squad,
      members: state.squad.members?.map((m) => ({ ...m, weeks: m.weeks.map((r) => (r.week === week ? change(r, m) : r)) })) ?? null,
    };
  switch (action.type) {
    case 'item':
      return mine(Number(action.item[1]), (r) => ({
        ...r,
        done: action.done ? [...new Set([...r.done, action.item])] : r.done.filter((i) => i !== action.item),
      }));
    case 'work':
      return mine(action.week, (r) => ({ ...r, work: { body: action.body, status: 'submitted', feedback: r.work?.feedback ?? null, reviewed_at: r.work?.reviewed_at ?? null } }));
    case 'quiz':
      return mine(action.week, (r) => ({ ...r, quiz: { attempts: r.quiz.attempts + 1, best: r.quiz.best } }));
    case 'schedule': {
      if (!state.squad) return state;
      const others = state.squad.sessions.filter((s) => s.week !== action.week);
      return { ...state, squad: { ...state.squad, sessions: [...others, { week: action.week, starts_at: action.startsAt, taught_at: null }] } };
    }
    case 'teach': {
      return {
        ...mine(action.week, (r) => ({ ...r, taught_at: now })),
        squad: theirs(action.week, (r, m) => ({ ...r, session: action.present.includes(m.id) ? 'present' : 'pending' })),
      };
    }
    case 'session':
      return { ...state, squad: theirs(action.week, (r, m) => (m.id === action.id ? { ...r, session: action.state } : r)) };
    case 'review':
      return {
        ...state,
        squad: theirs(action.week, (r, m) =>
          m.id === action.id && r.work ? { ...r, work: { ...r.work, status: action.accept ? 'accepted' : 'revise', feedback: action.feedback || null, reviewed_at: now } } : r),
      };
    case 'availability':
      return { ...state, region: action.region, time_zone: action.timeZone, windows: action.windows };
    case 'help':
      return { ...state, help_open: state.help_open + 1 };
  }
}

const MESSAGES: Record<string, string> = {
  no_training_access: 'Your training access has ended. Contact staff if that is a surprise.',
  week_not_open: 'That lesson is not open yet.',
  workshop_not_confirmed: 'Staff have not confirmed your Sunday attendance yet.',
  quiz_locked: 'The quiz opens after your session and your submission.',
  quiz_not_ready: 'This quiz is not ready yet. Staff still have to add it.',
  quiz_done: 'You already got all three. Nothing left to do here.',
  no_attempts_left: 'You have used every attempt for this lesson.',
  already_accepted: 'This work is already accepted.',
  no_squad: 'Staff have not given you a squad yet.',
  not_your_squad: 'That person is not in your squad now.',
  nothing_to_review: 'There is nothing new to review. Refresh the page.',
  feedback_required: 'Say what to change first.',
  too_many_requests: 'You have five open requests. Staff will answer those first.',
  invalid_availability: 'Check your time zone and times, then try again.',
  sign_in_required: 'Sign in to use your invite.',
  email_not_confirmed: 'Confirm your email first, then open the invite link again.',
  consent_required: 'The consent notice has changed. Reload the page and read it again.',
  invite_not_found: 'This invite link does not work any more. Ask staff for a new one.',
  invite_used: 'This invite was already used.',
  invite_expired: 'This invite has expired. Ask staff for a new one.',
  invite_other_email: 'This invite was sent to a different email. Sign in with that one.',
  staff_only: 'Only staff can do that.',
  already_added: 'That email is already in this cohort.',
  invalid_email: 'Enter a full email address.',
  not_matched: 'Approve a match that seats this person first.',
  not_invitable: 'This person has already joined or left.',
  match_stale: 'Someone in this match has changed. Make a new one.',
  match_not_open: 'This match was already decided.',
  squad_full: 'That squad is full.',
  fellow_not_available: 'That Fellow already leads a squad or has not joined.',
  person_not_found: 'That person is no longer in this cohort.',
};

export const NOT_LOADED = 'This page could not load the latest. Check your connection.';

/** A plain sentence for a database refusal. `other` is for anything unexpected, such as no connection. */
export function trainingError(error: { code?: string; message?: string }, other = 'That did not save. Check your connection and try again.'): string {
  if (error.code === 'PGRST202') return 'Training is not switched on yet. The database update still has to be applied.';
  return MESSAGES[error.message ?? ''] ?? other;
}
