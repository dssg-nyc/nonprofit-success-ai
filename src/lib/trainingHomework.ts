// Homework for the three leadership workshops (#132). Dates, page ranges and video ranges are
// as staff set them. The manual's PDF page numbers match its printed ones.

const MANUAL_URL =
  'https://d3n8a8pro7vhmx.cloudfront.net/themes/52e6e37401925b6f9f000002/attachments/original/1423171411/Organizers_Handbook.pdf?1423171411';
const HANDBOOK_URL = 'https://docs.google.com/document/d/1YdrgryctQDcZbazYWz90imIK2GF0VwwPgk_GNjN5iBI/edit';

export const handbookLink = (heading?: string) => (heading ? `${HANDBOOK_URL}#heading=${heading}` : HANDBOOK_URL);
export const manualLink = (page: number) => `${MANUAL_URL}#page=${page}`;

export interface Lecture {
  /** YouTube video id. */
  id: string;
  label: string;
  title: string;
}

// Resistance School, "Public Narrative" with Dr. Marshall Ganz, lessons in playlist order.
const LESSONS: readonly [string, string][] = [
  ['r1Z2Rog--P8', 'Introduction to Public Narrative'],
  ['QAvI7TH_qfM', 'Approach to Leadership'],
  ['UgfG4HU9F6Q', 'Theory of Organizing'],
  ['EfsfG3DkSuA', "Professor Ganz's Story of Self"],
  ['O-Q_fDOS1dQ', 'Motivation Through Story'],
  ['2JQlMw_-wg0', 'How to Tell a Story'],
  ['s1Rsc130h2s', 'Public Narrative Example'],
  ['tM41jmWa6vM', 'Debrief of the Example'],
  ['zCu-pW16Se8', 'Introduction to Story of Self'],
  ['lcaoaDrfQvI', 'Questions for a Story of Self'],
  ['MXBzO-yRYCo', 'Introduction to Coaching Others'],
  ['L9xyvLnR89Q', "Do's and Don'ts of Coaching"],
  ['CNQknCOxklc', "Debrief the Do's and Don'ts"],
  ['Kx9_-HB_r_U', 'Debrief the Public Narrative Course'],
  ['r_d1quco-r8', 'Conclusion and How to Applaud'],
];

const lectures = (from: number, to: number): Lecture[] =>
  LESSONS.slice(from - 1, to).map(([id, title], i) => ({ id, title, label: `Lecture ${from + i}` }));

export interface Homework {
  workshop: number;
  date: string;
  pages: { from: number; to: number; note: string };
  handbook: readonly { title: string; heading: string }[];
  watch: string | null;
  videos: readonly Lecture[];
}

export const HOMEWORK: readonly Homework[] = [
  {
    workshop: 1,
    date: '2/14',
    pages: { from: 1, to: 14, note: 'Introduction to Organizing and Telling Stories' },
    handbook: [
      { title: 'Introduction to Organizing', heading: 'h.aj0yvxvas40l' },
      { title: 'Telling Stories and Public Narrative', heading: 'h.nxml6tubuesp' },
      { title: 'Public Narrative worksheet', heading: 'h.svhuad1eyt5w' },
    ],
    watch: 'Dr. Marshall Ganz lectures 1 to 10',
    videos: [{ id: 'g7CW_10C7lQ', label: 'Start here', title: 'Marshall Ganz: Public Narrative' }, ...lectures(1, 10)],
  },
  {
    workshop: 2,
    date: '2/21',
    pages: { from: 15, to: 29, note: 'Building Relationships, Coaching and Structuring Teams' },
    handbook: [
      { title: 'Building Relationships', heading: 'h.mpdzc9l5oi3u' },
      { title: 'Coaching: Enabling Others', heading: 'h.h1bgqacpukis' },
      { title: 'Structuring Teams', heading: 'h.bt0l2yclz3kk' },
    ],
    watch: 'Dr. Marshall Ganz lectures 11 onwards',
    videos: lectures(11, LESSONS.length),
  },
  {
    workshop: 3,
    date: '2/28',
    pages: { from: 30, to: 41, note: 'The last chapter, on Strategy' },
    handbook: [
      { title: 'Strategizing', heading: 'h.4dvcrpu11xhl' },
      { title: 'The Data Diplomats Impact Model', heading: 'h.n929xir5xfrt' },
      { title: 'Acting: Tactics & Timelines', heading: 'h.kdkr67vikl6e' },
    ],
    watch: null,
    videos: [],
  },
];

/** Optional: Ganz's full Harvard course (spring 2014), recorded by the Leading Change Network. */
export const EXTRA_COURSE_URL = 'https://www.youtube.com/playlist?list=PL5naSQMdqJZ8jG-m_e-vAdXDOipdINrLD';
export const EXTRA_LECTURES: readonly { id: string; title: string }[] = [
  { id: 'NDZBPMdynx4', title: 'Week 1: Learning Organizing' },
  { id: 'Tto_SZZy_Ko', title: 'Week 1: Overview of Organizing' },
  { id: 'S31LgV0sNqU', title: 'Week 2: Telling Your Public Story' },
  { id: 'w8OsCu-Jvoo', title: 'Week 3: Organizing Project: People, Power, and Change' },
  { id: 'gZO1ALgcAg4', title: 'Week 4: Mobilizing Relationships to Build Community' },
  { id: 'TNMVmmqvvNs', title: 'Week 5: Creating Structure: Your Leadership Team' },
  { id: 'rM1zndmKElU', title: 'Week 6: Strategizing' },
  { id: 'ePC6LeAoVj0', title: 'Week 7: Mobilizing Resources: Action' },
  { id: 'uZ3Tb2yla9A', title: 'Week 8: Communities in Action: Organization' },
  { id: 'qLrj9dIUEe4', title: 'Week 9: Organizing Projects and Cases' },
  { id: 'Hl7FnZgipvM', title: 'Week 10: Organizing Projects and Cases' },
  { id: 'arMH3jpUkwc', title: 'Week 11: Organizing Projects and Cases' },
  { id: '8SOdaYmBfQk', title: 'Week 12: Becoming a Good Organizer' },
  { id: 'alfYsMBy9Qg', title: 'Week 13: Where Do We Go From Here?' },
];

/** Where each weekly reading lives in the Fellowship handbook. */
export const READING_HEADINGS: Readonly<Record<string, string>> = {
  'Telling Stories': 'h.nxml6tubuesp',
  'Public Narrative': 'h.mgtg8txxuwih',
  'Public Narrative worksheet': 'h.svhuad1eyt5w',
  'The 1:1 Meeting': 'h.4agkudzf8wtb',
  'Three Types of 1:1 Meetings': 'h.wqwr02gu0eme',
  'Hard Asks': 'h.yovqjyey8b5m',
  'The Five-Step Coaching Process': 'h.zavcmiq2xhs9',
  'Coaching Stories worksheet': 'h.8kl5zq77kcrz',
  'Structuring Teams': 'h.bt0l2yclz3kk',
  Strategizing: 'h.4dvcrpu11xhl',
  'The Data Diplomats Impact Model': 'h.n929xir5xfrt',
  'Acting: Tactics & Timelines': 'h.kdkr67vikl6e',
};
