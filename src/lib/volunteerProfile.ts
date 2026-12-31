/**
 * The volunteer intake asked of someone who joins a team by invite (#108), and how it
 * becomes a Salesforce Lead. Questions, options, field ids and the Web-to-Lead post mirror
 * the sign-up form on datadiplomats.org/volunteer (dssg-nyc/datadiplomats-website#49:
 * volunteerFields.js, volunteerLead.js, volunteerForm.json). Change them together.
 */

/** Public values, the same ones the website ships to every browser. */
export const WEB_TO_LEAD = {
  action: 'https://webto.salesforce.com/servlet/servlet.WebToLead?encoding=UTF-8&orgId=00Di8000003g51Z',
  orgId: '00Di8000003g51Z',
  recaptchaKeyName: 'nyc_dssg_org',
  recaptchaSiteKey: '6LczA1EuAAAAAINNGkXjRRXxL9OwR-I6gS0nRnRF', // gitleaks:allow (a reCAPTCHA site key is public; the browser widget is given it)
  customFieldIds: {
    expertise: '00NiE000000dy4L',
    experience: '00NiE000000dy5x',
    interests: '00NiE000000dyCP',
    associate: '00NiE000000dyE1',
    newsletter: '00NiE000000dyHF',
    contactConsent: '00NiE0000016vW5',
    conduct: '00NiE0000016vXh',
    github: '00NiE0000016vUT',
    linkedin: '00NiE0000016vSr',
    track: '00NiE0000016vMP',
    availability: '00NiE0000016vO1',
    status: '00NiE0000016vPd',
  },
} as const;

export interface Question {
  id: string;
  title: string;
  type: 'text' | 'textarea' | 'radio' | 'checkbox';
  options?: readonly string[];
  optional?: boolean;
  max?: number;
}

export const QUESTIONS: readonly Question[] = [
  { id: 'name', title: 'Name', type: 'text', max: 80 },
  { id: 'role', title: 'Current job or role', type: 'text', max: 128 },
  { id: 'github', title: 'GitHub handle', type: 'text', optional: true, max: 39 },
  { id: 'employer', title: 'Employer', type: 'text', optional: true, max: 200 },
  { id: 'status', title: 'Are you employed or a student?', type: 'radio', options: ['Employed', 'Student', 'Employed and studying', 'Neither right now'] },
  { id: 'location', title: 'Where are you based?', type: 'text', max: 40 },
  { id: 'linkedin', title: 'LinkedIn URL', type: 'text', optional: true, max: 255 },
  { id: 'track', title: 'Which role do you want to volunteer in?', type: 'radio', options: ['Data science', 'Data engineer', 'Forward deployed engineer', 'Other'] },
  {
    id: 'expertise',
    title: 'Domain of expertise',
    type: 'checkbox',
    options: ['Software Development', 'Data Engineering', 'Cybersecurity', 'Cloud Architecture', 'UX/UI Design', 'Analytics & Data Science', 'AI / NLP', 'Workflow Automation', 'DevOps', 'Database', 'Web Design', 'Other'],
  },
  { id: 'experience', title: 'Years of professional experience', type: 'radio', options: ['0-1 year', '2-5 years', '5-8 years', '8+ years'] },
  { id: 'type', title: 'Which type best describes you?', type: 'radio', optional: true, options: ['Business & Innovation', 'AI Engineering', 'Researcher'] },
  { id: 'availability', title: 'How much time can you give in a typical week?', type: 'radio', options: ['Under 2 hours', '2-5 hours', '5-10 hours', '10+ hours'] },
  { id: 'interests', title: 'Which nonprofit areas interest you?', type: 'checkbox', optional: true, options: ['Education', 'Health & Food', 'Government', 'Urban Transportation', 'Environment'] },
  { id: 'associate', title: 'Are you interested in being a DSSG-NYC Data Diplomat Associate?', type: 'radio', optional: true, options: ['Yes', 'No'] },
  { id: 'note', title: 'Is there anything else you want to tell us?', type: 'textarea', optional: true, max: 2000 },
];

export type Answers = Record<string, string | string[] | boolean | undefined>;

function normalizeLinkedIn(value: string): string {
  return value ? `https://${value.replace(/^https?:\/*/i, '')}` : '';
}

const text = (answers: Answers, name: string) => String(answers[name] ?? '').trim();

/** The first problem with the answers, or null when they can be sent. */
export function profileError(answers: Answers): string | null {
  for (const q of QUESTIONS) {
    const value = answers[q.id];
    const empty = Array.isArray(value) ? value.length === 0 : !String(value ?? '').trim();
    if (empty) {
      if (q.optional) continue;
      return `Please answer: ${q.title}`;
    }
    if (q.options) {
      const picked = Array.isArray(value) ? value : [value];
      if (Array.isArray(value) !== (q.type === 'checkbox') || picked.some((v) => !q.options!.includes(String(v)))) {
        return `Please pick from the list: ${q.title}`;
      }
    } else if (typeof value !== 'string' || (q.max && value.trim().length > q.max)) {
      return `Too long: ${q.title}`;
    }
  }
  const linkedin = text(answers, 'linkedin');
  if (linkedin && !/^https:\/\/([a-z]+\.)?linkedin\.com\/.+/i.test(normalizeLinkedIn(linkedin))) {
    return 'Enter a LinkedIn link, like linkedin.com/in/yourname.';
  }
  if (answers.conduct !== true) return 'Please confirm you reviewed the code of conduct and ethical standards.';
  if (answers.contactConsent !== true) return 'Please agree to be contacted about volunteering.';
  return null;
}

/** The Web-to-Lead form post. `email` comes from the signed-in account, not the form. */
export function webToLeadEntries(
  answers: Answers,
  email: string,
  captcha: { response: string; timestamp: number },
): [string, string][] {
  const words = text(answers, 'name').split(/\s+/);
  const entries: [string, string][] = [
    ['captcha_settings', JSON.stringify({ keyname: WEB_TO_LEAD.recaptchaKeyName, fallback: 'true', orgId: WEB_TO_LEAD.orgId, ts: String(captcha.timestamp) })],
    ['oid', WEB_TO_LEAD.orgId],
    ['retURL', 'https://www.datadiplomats.org/volunteer/?submitted=1'],
    ['lead_source', 'Volunteer'],
  ];
  const add = (name: string, value: string) => {
    if (value) entries.push([name, value]);
  };
  if (words.length > 1) add('first_name', words[0]);
  add('last_name', words.length > 1 ? words.slice(1).join(' ') : words[0]);
  add('email', email.trim().toLowerCase());
  add('company', text(answers, 'employer') || 'Individual');
  add('title', text(answers, 'role'));
  add('city', text(answers, 'location'));
  // The type goes in the description, as on the website: Salesforce's older field only takes 1 to 5.
  const type = text(answers, 'type');
  add('description', ['Joined a team by portal invite.', type && `Volunteer type: ${type}`, text(answers, 'note')].filter(Boolean).join('\n'));

  const custom = (key: keyof typeof WEB_TO_LEAD.customFieldIds, value: unknown) =>
    ([] as string[]).concat((value as string | string[] | undefined) ?? []).forEach((item) => add(WEB_TO_LEAD.customFieldIds[key], item));
  (['expertise', 'experience', 'interests', 'associate', 'track', 'availability', 'status'] as const).forEach((key) => custom(key, answers[key]));
  custom('github', text(answers, 'github').replace(/^@/, ''));
  custom('linkedin', normalizeLinkedIn(text(answers, 'linkedin')));
  custom('conduct', '1');
  custom('contactConsent', '1');
  custom('newsletter', answers.newsletter ? 'Opted in' : 'No newsletter');
  entries.push(['g-recaptcha-response', captcha.response]);
  return entries;
}
