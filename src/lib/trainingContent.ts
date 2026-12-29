import type { JourneyQuest } from './clientJourney';

/**
 * The four weekly lessons (#124). A Fellow learns a lesson on Sunday and teaches the same one
 * to their squad before the next Sunday, so both roles read from this one list.
 * Quiz answers are never kept here: anything in this file reaches the browser.
 */
export interface QuizQuestion {
  id: string;
  question: string;
  options: readonly string[];
}

export interface TrainingWeek {
  id: string;
  title: string;
  goal: string;
  why: string;
  readings: readonly { title: string; about: string }[];
  /** Ticked off before the session. */
  prep: readonly JourneyQuest[];
  /** The walkthrough shown until the recording exists. */
  demo: readonly string[];
  /** The 25-minute pair practice in the middle of the session. */
  practice: string;
  artifact: { title: string; ask: string; checks: readonly string[] };
  /** What a coach should see or hear when the lesson has landed. */
  evidence: string;
  quiz: readonly QuizQuestion[];
}

export const TRAINING_WEEKS: readonly TrainingWeek[] = [
  {
    id: 'public-narrative',
    title: 'Public narrative',
    goal: 'Find the invitation in your story: a challenge, a choice, an outcome and one clear ask.',
    why: 'People join people. A short, true story shows what you value and gives someone a reason to say yes.',
    readings: [
      { title: 'Telling Stories', about: 'How a challenge, a choice and an outcome make a story move.' },
      { title: 'Public Narrative', about: 'Story of self, story of us, and the ask that belongs to now.' },
      { title: 'Public Narrative worksheet', about: 'Fill this in as you draft. Bring it to the session.' },
    ],
    prep: [
      { id: 'w1-read', label: 'Read all three pieces' },
      { id: 'w1-story', label: 'Write a 90-second story of self' },
      { id: 'w1-ask', label: 'Add one line for "us" and a specific ask for "now"' },
      { id: 'w1-care', label: 'Bring one reason your audience might care' },
    ],
    demo: [
      'Name the challenge in one sentence.',
      'Say the choice you made, and what it cost you.',
      'Share the outcome and the value behind it.',
      'End with one ask that someone can answer today.',
    ],
    practice: 'Tell your story to a partner. They name the choice and the value they heard, then say what you asked for. Refine it and tell it again.',
    artifact: {
      title: 'Your revised 90-second story',
      ask: 'Paste the script you ended with, and one piece of feedback you used.',
      checks: ['The choice is clear', 'A listener could repeat the value', 'The ask says what happens next'],
    },
    evidence: 'A listener can repeat the shared value and the next step without guessing.',
    quiz: [
      { id: 'w1-q1', question: 'A volunteer tells a moving story and stops. What is missing?', options: ['A longer opening', 'A specific ask for now', 'More statistics', 'A second story'] },
      { id: 'w1-q2', question: 'Your partner cannot say what you chose. What do you fix first?', options: ['The moment you made the choice', 'Your slides', 'The closing line', 'The volume of your voice'] },
      { id: 'w1-q3', question: 'Which ask is easiest to answer?', options: ['"Get involved some time"', '"Support our mission"', '"Will you join our Tuesday call?"', '"Think about it"'] },
    ],
  },
  {
    id: 'relationships',
    title: 'Relationships',
    goal: 'Hold a real one-to-one: open questions first, then one honest ask.',
    why: 'Teams grow one conversation at a time. A good one-to-one leaves both people clear about what happens next.',
    readings: [
      { title: 'The 1:1 Meeting', about: 'The shape of a recruitment conversation.' },
      { title: 'Three Types of 1:1 Meetings', about: 'Recruiting, checking in and moving someone up.' },
      { title: 'Hard Asks', about: 'How to ask plainly, and how to hear no.' },
    ],
    prep: [
      { id: 'w2-read', label: 'Read all three pieces' },
      { id: 'w2-questions', label: 'Write five open questions' },
      { id: 'w2-reason', label: 'Write your genuine reason for reaching out' },
      { id: 'w2-agenda', label: 'Bring a draft one-to-one agenda' },
    ],
    demo: ['Open with why you reached out to this person.', 'Ask about values, interests and time.', 'Make one specific, low-pressure ask.', 'Repeat the decision back in their words.'],
    practice: 'Role-play a recruitment one-to-one. Ask before you pitch, and practice hearing "no" without arguing.',
    artifact: {
      title: 'A one-to-one note with no names',
      ask: 'Write the shared interest, the decision, the next action, its owner and its date.',
      checks: ['No names or contact details', 'The decision is clear', 'The next action has an owner and a date'],
    },
    evidence: 'The other person makes a clear choice, and only what is needed to follow up is written down.',
    quiz: [
      { id: 'w2-q1', question: 'When do you make the ask in a one-to-one?', options: ['In the first minute', 'After you learn what they care about', 'By email afterwards', 'Never'] },
      { id: 'w2-q2', question: 'Someone says no. What do you do?', options: ['Explain again', 'Offer a bigger role', 'Thank them and confirm what you heard', 'Ask a friend to try'] },
      { id: 'w2-q3', question: 'What belongs in your note?', options: ['Their phone number', 'Family details they shared', 'The next action, owner and date', 'Everything they said'] },
    ],
  },
  {
    id: 'coaching-and-teams',
    title: 'Coaching and teams',
    goal: 'Coach someone through their own next step, and give the team a shape.',
    why: 'If you take over, the team stops when you do. Coaching leaves the action with the person who owns it.',
    readings: [
      { title: 'The Five-Step Coaching Process', about: 'Observe, diagnose, intervene, act, check in.' },
      { title: 'Coaching Stories worksheet', about: 'Work through one real challenge, with no names.' },
      { title: 'Structuring Teams', about: 'Purpose, roles that need each other, and shared norms.' },
    ],
    prep: [
      { id: 'w3-read', label: 'Read all three pieces' },
      { id: 'w3-challenge', label: 'Bring one leadership challenge, with no names' },
      { id: 'w3-charter', label: 'Sketch a team purpose and the roles it needs' },
      { id: 'w3-norm', label: 'Write one working norm' },
    ],
    demo: ['Ask what is happening before you advise.', 'Name what is in the way: skill, will or structure.', 'Let the volunteer choose the action.', 'Agree on what you will look for next time.'],
    practice: 'Rotate coach, volunteer and observer. The volunteer picks the action. The observer says who owned it.',
    artifact: {
      title: 'Team charter and coaching note',
      ask: 'Share your charter, and a short note on the action the volunteer chose.',
      checks: ['A shared purpose', 'Roles that depend on each other', 'The volunteer owns the action'],
    },
    evidence: 'The volunteer owns the action, and the team has named who does what by when.',
    quiz: [
      { id: 'w3-q1', question: 'A volunteer missed their prep. What comes first?', options: ['Do it for them', 'Ask what got in the way', 'Remove them', 'Send the slides again'] },
      { id: 'w3-q2', question: 'Who chooses the next action?', options: ['The coach', 'The observer', 'The volunteer', 'Staff'] },
      { id: 'w3-q3', question: 'What makes roles interdependent?', options: ['Everyone has the same job', 'Each role needs another to finish', 'One person approves it all', 'Roles change weekly'] },
    ],
  },
  {
    id: 'strategy-and-action',
    title: 'Strategy and action',
    goal: 'Tie one action to a named outcome and a measure you can check.',
    why: 'Busy is not the same as useful. A plan says what must change, and how you will know.',
    readings: [
      { title: 'Strategizing', about: 'Turn what you have into what you need.' },
      { title: 'The Data Diplomats Impact Model', about: 'From one project to a resource others can reuse.' },
      { title: 'Acting: Tactics & Timelines', about: 'Pick a tactic, set the milestone, run it.' },
    ],
    prep: [
      { id: 'w4-read', label: 'Read all three pieces' },
      { id: 'w4-need', label: 'Pick a fictional nonprofit need' },
      { id: 'w4-milestone', label: 'Write one milestone and one measure' },
      { id: 'w4-chain', label: 'Draw how one result could help another chapter' },
    ],
    demo: ['Say who leads and what must change.', 'Pick one tactic that fits the people you have.', 'Set one milestone with a date.', 'Name the evidence that would show it worked.'],
    practice: 'Teams challenge each other\'s strategy, choose a tactic and name the evidence they would look for.',
    artifact: {
      title: 'One-page action plan',
      ask: 'Share the outcome, the tactic, the milestone, the owner and the measure.',
      checks: ['One named outcome', 'One measure', 'No impact claimed before it is measured'],
    },
    evidence: 'The plan ties an action to an outcome and a measure, without claiming impact nobody measured.',
    quiz: [
      { id: 'w4-q1', question: 'Which of these is an outcome?', options: ['Hold three meetings', 'Post every day', 'Families find a food site in one search', 'Build a dashboard'] },
      { id: 'w4-q2', question: 'What makes a milestone useful?', options: ['It has a date and an owner', 'It sounds ambitious', 'It covers the whole year', 'It has a logo'] },
      { id: 'w4-q3', question: 'You have no baseline yet. What can you say?', options: ['It doubled our impact', 'It worked well', 'We have not measured it yet', 'Everyone loved it'] },
    ],
  },
];

/** The session run sheet: the same sixty minutes every week. */
export const SESSION_PARTS = [
  { minutes: 10, name: 'Recap', goal: 'Hear one win and one hard moment from last week.' },
  { minutes: 10, name: 'Demo', goal: 'Show the skill once, start to finish.' },
  { minutes: 25, name: 'Practice', goal: 'Pairs try it, swap, and try again.' },
  { minutes: 10, name: 'Feedback', goal: 'Name what landed and one thing to change.' },
  { minutes: 5, name: 'Commit', goal: 'Everyone says one action and a day.' },
] as const;
