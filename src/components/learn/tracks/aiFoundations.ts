import type { Track } from '../types';

export const aiFoundations: Track = {
  id: 'ai-foundations',
  title: 'AI Foundations',
  summary:
    'Start here. What AI tools are good and bad at, what never to paste into them, and how to check what they give you — so everything else you learn is safe to use.',
  required: true,
  tools: ['Any AI assistant (ChatGPT, Gemini, Claude, Copilot)'],
  lessons: [
    {
      id: 'what-ai-is-good-at',
      title: 'What AI is good at, and where it goes wrong',
      minutes: 10,
      why:
        'Small teams are told AI will save hours, then get a confident answer that turns out to be wrong. Knowing which jobs AI does well — and which it quietly gets wrong — is the difference between saving time and creating rework.',
      watch: {
        steps: [
          'Good at: first drafts, rewording for a different reader, summarizing a long document you give it, turning notes into a list, explaining a formula or term.',
          'Weak at: facts it was not given (it can invent statistics, funders, deadlines and citations), recent events, math on large tables, and anything that needs your organization’s context.',
          'The rule of thumb: give it the facts, let it do the wording. Never ask it for facts you then use without checking.',
          'Watch the same question asked two ways: "What foundations fund youth programs in the Bronx?" (invented answers) versus "Here is our program description; rewrite it for a funder" (useful).',
        ],
      },
      tryIt: {
        prompt:
          'Here are my notes from a staff meeting. Turn them into a short list of decisions and a list of action items with an owner for each. Do not add anything that is not in the notes.\n\n[paste your meeting notes — no names of clients or donors]',
        exampleOutput:
          'Decisions:\n- Move the volunteer orientation to the second Saturday of each month.\n- Use one shared sign-up sheet for all events.\n\nAction items:\n- Program lead: update the orientation calendar by Friday.\n- Operations: create the shared sign-up sheet.\n- Unassigned in the notes: who emails last month’s volunteers?',
      },
      applyIt: [
        'Pick one task you did this week that was mostly writing or reorganizing text.',
        'Write down the facts the task needs, then ask an AI tool to do only the wording.',
        'Compare its draft with what you would have written. Note what you kept and what you fixed.',
      ],
      checkIt: [
        'Every fact, number, name and date in the output came from you, not from the AI.',
        'Nothing was added that you did not ask for ("Do not add anything" is worth repeating).',
        'It reads like your organization, not like a brochure.',
      ],
      reflect: 'How long did that task take before, and how long with AI including your checking?',
    },
    {
      id: 'your-ai-use-policy',
      title: 'Your AI use policy in one page',
      minutes: 15,
      why:
        'Funders, boards and partners increasingly ask how you use AI. A one-page policy answers them, and it gives staff and volunteers permission to use AI confidently within clear limits.',
      watch: {
        steps: [
          'A useful policy covers five things: which tools are approved, what data may never go into them, who reviews AI-assisted work before it goes out, when you disclose AI use, and who to ask.',
          'Keep it to one page. A policy nobody reads protects nobody.',
          'Name an owner who updates it every six months, because the tools change.',
        ],
      },
      tryIt: {
        prompt:
          'Draft a one-page AI use policy for a small nonprofit (8 staff, 40 volunteers) that serves youth. Cover: approved tools, data that must never be entered (client, youth, donor and volunteer personal information), human review before anything is published or sent, when we tell people AI was used, and who to contact with questions. Plain language, short sections, no legal jargon.',
        exampleOutput:
          'Approved tools: Gemini in our Google Workspace account; no personal accounts for work.\nNever enter: names, contact details, case notes or any information about the youth we serve, donors or volunteers.\nHuman review: a staff member reads and edits anything AI helped write before it is sent or published.\nDisclosure: we say so when AI drafted a substantial part of a grant, report or public statement, if the funder or reader asks or requires it.\nQuestions: the Operations Manager owns this policy and reviews it every six months.',
      },
      applyIt: [
        'Run the prompt with your own organization’s size and who you serve.',
        'Check it against any existing data or privacy policy you have, and your funders’ rules.',
        'Have your executive director or board chair approve it, then share it with staff and volunteers.',
      ],
      checkIt: [
        'It names the specific kinds of personal data your organization holds.',
        'It does not promise anything you cannot actually do (for example, auditing every AI use).',
        'It names a real person as the owner and a review date.',
      ],
      reflect: 'Who in your organization was already using AI before you had a policy, and for what?',
    },
    {
      id: 'what-never-to-paste',
      title: 'What never to paste into an AI tool',
      minutes: 10,
      why:
        'The people you serve trust you with their information. Most AI tools may store what you type, and some use it to train future models. One pasted client list can break that trust and your obligations to funders.',
      watch: {
        steps: [
          'Never paste: names, emails, phone numbers or addresses of clients, donors or volunteers; case notes; health, immigration or financial details; donation histories tied to a person; passwords or account numbers.',
          'Safe to paste: your public mission statement, program descriptions, published reports, a grant RFP, your own draft text, and data with every identifying detail removed.',
          'De-identify first: replace names with roles ("Participant A", "a major donor"), round numbers, and remove anything that could point to one person.',
          'Use your organization’s workspace account, not a personal one, so your admin controls retention.',
        ],
      },
      tryIt: {
        prompt:
          'I will paste a short case story. Before I use it in a newsletter, rewrite it so no individual could be identified: replace names with roles, remove ages, schools, neighborhoods and dates, and keep the impact of the story.\n\n[paste a story you have ALREADY removed names from — practice on a made-up one first]',
        exampleOutput:
          'A teenager in our after-school program arrived quiet and unsure about college. Over the year, with weekly tutoring and a mentor, they completed their first college application and now help newer students do the same.',
      },
      applyIt: [
        'List the kinds of personal data your organization handles (client records, donor CRM, volunteer sign-ups).',
        'For each, write down whether it may ever go into an AI tool. The default answer is no.',
        'Add the list to your AI use policy.',
      ],
      checkIt: [
        'Before pasting anything, ask: could this identify a real person, alone or combined with other details?',
        'Small details count: a rare job title, a small town and an age together can identify someone.',
        'When unsure, do not paste it. Describe the situation in general terms instead.',
      ],
      reflect: 'Which of your everyday tasks involve personal data, and how will you handle them now?',
    },
    {
      id: 'checking-ai-output',
      title: 'Checking AI output before it goes out',
      minutes: 10,
      why:
        'Anything sent under your organization’s name is your responsibility, whoever drafted it. A two-minute check catches invented facts, wrong tone and promises you cannot keep.',
      watch: {
        steps: [
          'Facts: check every number, date, name, quote and citation against your own source. If you cannot find a source, delete it.',
          'Promises: look for commitments you did not intend ("we will serve 500 families").',
          'Tone: read it aloud. Does it sound like you, and is it respectful of the people you serve?',
          'Fit: does it answer what was actually asked (the funder’s question, the board’s request)?',
        ],
      },
      tryIt: {
        prompt:
          'Review the draft below as a careful editor. List: (1) every factual claim that needs a source, (2) any promise or commitment, (3) any sentence that sounds generic or exaggerated. Do not rewrite it; just list the issues.\n\n[paste an AI-assisted draft]',
        exampleOutput:
          '1. Claims needing a source: "serves over 1,000 youth annually"; "graduation rates rose 40%".\n2. Commitments: "we will expand to three new sites next year".\n3. Generic or exaggerated: "transformative, life-changing impact"; "unparalleled community support".',
      },
      applyIt: [
        'Take the last AI-assisted piece your organization sent or is about to send.',
        'Run the review prompt, then fix each issue using your own records.',
        'Add the four checks (facts, promises, tone, fit) to your AI use policy as the review step.',
      ],
      checkIt: [
        'Every flagged fact now matches a source you can point to.',
        'Every commitment is one your leadership has agreed to.',
        'A colleague who did not write it has read it.',
      ],
      reflect: 'What did the check catch that you would have missed?',
    },
  ],
};
