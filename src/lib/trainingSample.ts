import type { TrainingRole } from './trainingGate';
import type { SquadMember, TrainingState, WeekRecord } from './trainingState';

/**
 * SAMPLE people and progress for the dev-only training preview (#124). Nobody here is real,
 * and every preview screen says so.
 */

const week = (n: number, change: Partial<WeekRecord> = {}): WeekRecord => ({
  week: n, workshop: null, session: null, taught_at: null, done: [], work: null, quiz: { attempts: 0, best: null }, ...change,
});
const weeks = (first: Partial<WeekRecord>): WeekRecord[] => [week(1, first), week(2), week(3), week(4)];

const READ = ['w1-read', 'w1-story', 'w1-ask', 'w1-care'];
const work = (body: string, status: 'submitted' | 'accepted' = 'submitted', feedback: string | null = null) =>
  ({ body, status, feedback, reviewed_at: feedback ? '2026-01-01T00:00:00Z' : null });

const member = (number: number, joined: boolean, first: Partial<WeekRecord>): SquadMember => ({ id: `s${number}`, number, joined, weeks: weeks(first) });

const SQUAD: SquadMember[] = [
  member(1, true, {
    done: [...READ, 'w1-video'],
    work: work('I almost left my first tech job. Then a teacher asked me to help her class. I stayed. Will you mentor one student this month?', 'accepted', 'Your choice is clear, and I know what to do next. Try pausing before the ask.'),
  }),
  member(2, true, {
    done: [...READ, 'w1-video'],
    work: work('When our food pantry lost its volunteer list, I chose to call every family myself. Forty calls later, I knew their names. Will you make five calls with me on Thursday?'),
  }),
  member(3, true, {
    done: [...READ, 'w1-video'],
    work: work('I grew up translating letters for my neighbors. I chose to keep doing it after school. I would love for people to get involved.'),
  }),
  member(4, true, { done: READ }),
  member(5, true, { done: ['w1-read'] }),
  member(6, false, {}),
];

export function sampleTraining(role: TrainingRole): TrainingState {
  const fellow = role === 'fellow';
  return {
    role,
    number: fellow ? 1 : 3,
    region: 'northeast',
    time_zone: 'America/New_York',
    windows: ['tue-eve', 'thu-eve', 'sat-am'],
    cohort: { label: 'Sample cohort', open_week: 1, pass_mark: 10, quiz_attempts: 3 },
    weeks: weeks(
      fellow
        ? { workshop: 'present', done: [...READ, 'w1-video'] }
        : {
            session: 'present',
            done: ['w1-read', 'w1-story'],
            work: { body: 'I grew up translating letters for my neighbors. I chose to keep doing it after school. I would love for people to get involved.', status: 'revise', feedback: 'I can hear the choice you made. Next, make the last line something I can say yes to.', reviewed_at: '2026-01-01T00:00:00Z' },
          },
    ),
    completion: null,
    help_open: 0,
    squad: { number: 1, fellow_number: 1, size: SQUAD.length, ready: 3, sessions: [], members: fellow ? SQUAD : null },
  };
}

export interface SampleRegion {
  id: string;
  name: string;
  /** Rough center of the region, for the map. */
  lon: number;
  lat: number;
  fellows: number;
  associates: number;
  volunteers: number;
}

/** Real counts wait for the consent decision, so the network is a sample for everyone. */
export const SAMPLE_REGIONS: readonly SampleRegion[] = [
  { id: 'northeast', name: 'Northeast', lon: -75.5, lat: 41.6, fellows: 3, associates: 18, volunteers: 5 },
  { id: 'south', name: 'South', lon: -86, lat: 33.4, fellows: 2, associates: 14, volunteers: 4 },
  { id: 'midwest', name: 'Midwest', lon: -92.5, lat: 42, fellows: 2, associates: 13, volunteers: 3 },
  { id: 'west', name: 'West', lon: -116.5, lat: 38.8, fellows: 3, associates: 20, volunteers: 5 },
];
/** The region the previewed person belongs to. */
export const SAMPLE_HOME_REGION = 'northeast';

/** SAMPLE suggestions for the preview: Thursday evening, Saturday morning and Tuesday evening, New York time. */
export function sampleMeetingTimes(monday: string) {
  const at = (days: number, hour: number) => new Date(Date.parse(`${monday}T00:00:00Z`) + (days * 24 + hour + 5) * 3_600_000).toISOString();
  return { people: 6, marked: 5, fellow_marked: true, times: [{ starts_at: at(3, 19), fit: 5 }, { starts_at: at(5, 10), fit: 4 }, { starts_at: at(1, 18), fit: 3 }] };
}
