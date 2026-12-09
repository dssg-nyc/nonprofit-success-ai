import type { Track } from '../types';

export const volunteerEngagement: Track = {
  id: 'volunteer-engagement',
  title: 'Volunteer engagement',
  summary:
    'Recruit, schedule, thank and keep volunteers: clearer role descriptions, shift plans, recognition and feedback surveys, with AI doing the first draft.',
  required: false,
  tools: ['Google Forms', 'Google Sheets', 'Gmail', 'Any AI assistant'],
  lessons: [
    {
      id: 'role-descriptions',
      title: 'Volunteer role descriptions people say yes to',
      minutes: 12,
      why:
        'Vague asks ("we need help!") get few volunteers. A clear role — what you’ll do, how long, what you’ll gain — gets more of the right people. AI turns your notes into a clear, friendly description.',
      watch: {
        steps: [
          'List the tasks, time commitment, skills needed, training given and who they report to.',
          'Ask AI for a short description that leads with impact and is honest about the time it takes.',
          'Check any requirement such as a background check against your own policy.',
        ],
      },
      tryIt: {
        prompt:
          'Write a volunteer role description (under 200 words) for a Saturday food pantry greeter. Details: 3-hour shifts, twice a month; welcome visitors, explain how the pantry works, help with sign-in; no experience needed, 1-hour training provided; friendly and patient; Spanish a plus but not required. Lead with the difference the role makes. End with how to sign up: [link].',
        exampleOutput:
          'A good description opens with why greeters matter (the first face people see), lists the duties as bullets, states the exact time commitment, says no experience is needed and training is provided, mentions Spanish as a plus, and ends with the sign-up link.',
      },
      applyIt: [
        'Pick the role you have the hardest time filling.',
        'Write your notes on it, then generate a description.',
        'Post it where you recruit, and track how many sign-ups it brings.',
      ],
      checkIt: [
        'The time commitment is honest.',
        'Requirements match your policies (age, background checks).',
        'The language welcomes people of every background and ability.',
      ],
      reflect: 'Did the new description bring more sign-ups than the old one?',
    },
    {
      id: 'shift-scheduling',
      title: 'Plan shifts without the spreadsheet headache',
      minutes: 12,
      why:
        'Scheduling volunteers by email chain is slow and things get missed. A simple sign-up form linked to a Sheet, set up with AI’s help, saves hours every month.',
      watch: {
        steps: [
          'Use a Google Form for availability and a Sheet for the schedule.',
          'Ask AI to design the form questions and the Sheet layout, with formulas to flag understaffed shifts.',
          'Collect only what you need: name, contact, availability. Nothing more.',
        ],
      },
      tryIt: {
        prompt:
          'Help me set up volunteer scheduling with Google Forms and Sheets. We run 3 shifts on Saturdays (9–12, 12–3, 3–6) and need 4 volunteers per shift. Give me: the form questions (keep it short), the Sheet layout for the schedule, and a formula that highlights any shift with fewer than 4 volunteers. Do not include questions that collect sensitive personal information.',
        exampleOutput:
          'A short form: name, email, preferred shifts (checkboxes), any dates unavailable. A schedule tab with dates as rows and shifts as columns. =COUNTIF() to count volunteers per shift, with conditional formatting that turns cells red when the count is under 4.',
      },
      applyIt: [
        'Build the form and the Sheet for next month’s shifts.',
        'Share the form with your volunteers.',
        'Check the red cells weekly and send targeted asks for those shifts.',
      ],
      checkIt: [
        'The form collects only what you need.',
        'The Sheet is shared only with the people who coordinate.',
        'The understaffed formula gives the right count for a shift you check by hand.',
      ],
      reflect: 'How many hours a month did scheduling take before, and now?',
    },
    {
      id: 'volunteer-recognition',
      title: 'Recognition that keeps volunteers coming back',
      minutes: 10,
      why:
        'Volunteers leave when they feel unseen. Specific, timely thanks costs nothing and keeps them. AI helps you thank many people personally without it sounding like a form letter.',
      watch: {
        steps: [
          'Note one specific thing each volunteer did (you, not the AI, know this).',
          'Ask AI for a few short message styles, and use the specifics yourself.',
          'Mix the channels: a note, a mention in your newsletter (with permission), a small event.',
        ],
      },
      tryIt: {
        prompt:
          'Give me 5 short, different ways (under 60 words each) to thank a volunteer for a specific contribution. Use placeholders [First name] and [specific thing they did]. Make them sound personal, not corporate. Then suggest 5 low-cost recognition ideas for a small nonprofit.',
        exampleOutput:
          'Five short messages with different openings that each name the specific contribution, plus low-cost ideas such as a handwritten card, a shout-out in the newsletter (with permission), a "volunteer of the month" photo, a thank-you breakfast, and a reference letter for students.',
      },
      applyIt: [
        'List five volunteers and one specific thing each did this month.',
        'Send each a personal thank-you this week using a style you like.',
        'Pick one recognition idea to try next month.',
      ],
      checkIt: [
        'Each thank-you names something real the person did.',
        'You asked before naming anyone publicly.',
        'No one was left out by mistake.',
      ],
      reflect: 'How many of the volunteers you thanked signed up for another shift?',
    },
    {
      id: 'feedback-survey',
      title: 'A volunteer feedback survey you can act on',
      minutes: 12,
      why:
        'You can’t fix what you don’t hear. A short survey shows why volunteers stay or leave, and AI can help you write good questions and sum up the answers — once names are removed.',
      watch: {
        steps: [
          'Keep it to 5–7 questions and under 5 minutes.',
          'Mix rating questions with one or two open ones.',
          'Remove names and emails before asking AI to summarize the open answers.',
        ],
      },
      tryIt: {
        prompt:
          'Write a 6-question volunteer feedback survey for Google Forms. Goals: learn what volunteers enjoy, what frustrates them, and what would make them more likely to keep volunteering. Include 4 rating-scale questions and 2 open-ended questions. Keep the wording neutral, not leading. Make responses anonymous by default.',
        exampleOutput:
          'Rating questions on how welcome they feel, how clear their role is, how well they were trained and how likely they are to keep volunteering; open questions on the best part of volunteering and one thing that would make it better. A good survey avoids leading wording such as "How great was…".',
      },
      applyIt: [
        'Build the survey in Google Forms and send it to your volunteers.',
        'After two weeks, export the answers and remove anything that identifies a person.',
        'Ask AI for the top three themes in the open answers, then check them against the answers yourself.',
      ],
      checkIt: [
        'Responses really are anonymous (the form doesn’t collect emails).',
        'The themes match what the answers actually say.',
        'You share back with volunteers one thing you’ll change.',
      ],
      reflect: 'What is one change you will make because of what volunteers told you?',
    },
  ],
};
