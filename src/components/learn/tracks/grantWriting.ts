import type { Track } from '../types';

export const grantWriting: Track = {
  id: 'grant-writing',
  title: 'Grant writing',
  summary:
    'Use AI to draft faster without losing your voice or your facts: need statements, outcomes, budget narratives and fitting a funder’s word limits.',
  required: false,
  tools: ['Google Docs', 'Any AI assistant'],
  lessons: [
    {
      id: 'need-statement',
      title: 'Write a need statement from your own data',
      minutes: 15,
      why:
        'The need statement is where many applications lose reviewers: too general, or full of statistics nobody can verify. AI can organize your evidence into a clear argument — if you give it the evidence.',
      watch: {
        steps: [
          'Gather 3–5 facts first: one local statistic with its source, one from your own program data, one short (de-identified) story.',
          'Ask the AI to build the argument only from those facts, in the order: the problem, who it affects locally, what happens if nothing changes, why your organization.',
          'Never ask the AI to supply statistics. It will invent plausible-sounding ones.',
        ],
      },
      tryIt: {
        prompt:
          'Write a 250-word need statement for a grant application using ONLY the facts below. Structure: the problem, who it affects in our community, the cost of doing nothing, and why we are positioned to help. Do not add statistics or facts that are not listed.\n\nFacts:\n- [local statistic + source]\n- [your program data]\n- [a de-identified participant story]\n- [what makes your approach different]',
        exampleOutput:
          'A good draft opens with the local problem in one sentence, uses each of your facts once with its source, includes the short story to make it human, and ends by connecting the need to your program — with no numbers you did not provide.',
      },
      applyIt: [
        'Pick an application you are working on, and copy the funder’s exact need-statement question.',
        'Collect your facts with their sources in a Google Doc.',
        'Run the prompt with the funder’s question added, then edit the draft in your own words.',
      ],
      checkIt: [
        'Every statistic has a source you can cite and matches it exactly.',
        'The participant story cannot identify anyone.',
        'It answers the funder’s actual question, in their order.',
      ],
      reflect: 'How long did your last need statement take, and how long did this one take?',
    },
    {
      id: 'outcomes-and-logic-model',
      title: 'Outcomes and a simple logic model',
      minutes: 15,
      why:
        'Funders want to know what will change, not only what you will do. Turning activities into measurable outcomes is hard to do alone; AI is a good thinking partner for it.',
      watch: {
        steps: [
          'A logic model links: inputs (staff, money) → activities (tutoring) → outputs (sessions held) → outcomes (reading levels improve).',
          'Outcomes must be things you can actually measure with the data you collect or will collect.',
          'Ask AI to propose outcomes and indicators, then cut any you could not measure.',
        ],
      },
      tryIt: {
        prompt:
          'Our program: [describe activities, who you serve, how often]. Propose a simple logic model as a table with columns Inputs, Activities, Outputs, Short-term outcomes, Long-term outcomes. For each outcome, suggest one indicator and how a small nonprofit could realistically measure it. Keep it to 3 outcomes.',
        exampleOutput:
          'Activities: weekly 1:1 tutoring. Output: 30 students x 30 sessions. Short-term outcome: students improve reading level. Indicator: percentage of students gaining one reading level, measured with the school’s existing fall and spring assessment.',
      },
      applyIt: [
        'Run the prompt for one of your programs.',
        'Cross out any indicator you do not have a way to measure today.',
        'Share the table with the program lead and agree on the final three outcomes.',
      ],
      checkIt: [
        'Every outcome has a measurement you can really carry out.',
        'Targets (numbers and percentages) come from your history, not from the AI.',
        'Program staff agree the outcomes reflect the work.',
      ],
      reflect: 'Which outcome are you measuring now that you were not before?',
    },
    {
      id: 'budget-narrative',
      title: 'Budget narrative that matches the numbers',
      minutes: 10,
      why:
        'Reviewers check that the budget narrative explains every line and adds up. AI can turn a budget table into clear prose, but only you can make sure the numbers are right.',
      watch: {
        steps: [
          'Paste the budget table (no salaries tied to named people — use roles).',
          'Ask for one short paragraph per line explaining what it buys and why it is needed for the program.',
          'Do the math yourself. AI often makes arithmetic errors on tables.',
        ],
      },
      tryIt: {
        prompt:
          'Here is our project budget (roles, not names). Write a budget narrative with one short paragraph per line: what it pays for and why it is necessary for the program’s outcomes. Repeat each amount exactly as given. Do not add lines or totals.\n\n[paste budget table]',
        exampleOutput:
          'Program Coordinator (0.5 FTE) — $28,000: coordinates tutor schedules, tracks attendance and reading assessments, and is the main contact for families. This role is essential to delivering 900 tutoring sessions and measuring outcomes.',
      },
      applyIt: [
        'Use the budget from a current or past application.',
        'Run the prompt, then compare every amount in the narrative with the table.',
        'Check the narrative uses the funder’s own budget categories.',
      ],
      checkIt: [
        'Every amount matches the table exactly; totals were checked by a person, not the AI.',
        'Indirect or overhead costs follow the funder’s rules.',
        'Each line ties to an activity or outcome in the proposal.',
      ],
      reflect: 'Did the narrative surface any budget line that was hard to justify?',
    },
    {
      id: 'fit-word-limits',
      title: 'Fit a funder’s word and character limits',
      minutes: 10,
      why:
        'Online grant portals cut you off at a character limit, often at 11 p.m. on deadline day. AI is very good at shortening while keeping meaning — when you tell it what must stay.',
      watch: {
        steps: [
          'Tell the AI the exact limit and whether it counts words or characters (with or without spaces).',
          'List what must stay: key numbers, the program name, the funder’s priority words.',
          'Count it yourself afterwards with your word processor. AI counts are often wrong.',
        ],
      },
      tryIt: {
        prompt:
          'Shorten the answer below to at most 1,500 characters including spaces. Keep: [program name], [key numbers], and the phrase "[funder’s priority wording]". Keep our voice; cut repetition and adjectives first.\n\n[paste your draft answer]',
        exampleOutput:
          'A shorter version that keeps every number and the funder’s priority wording, drops repeated points and filler adjectives, and reads naturally — which you then count in Google Docs (Tools → Word count).',
      },
      applyIt: [
        'Take an answer that is over its limit.',
        'Run the prompt with your must-keep list.',
        'Check the count in Google Docs and read it once more for meaning.',
      ],
      checkIt: [
        'The count is within the limit by your own tool, not the AI’s claim.',
        'No key number or commitment changed while shortening.',
        'It still answers the question asked.',
      ],
      reflect: 'How much time did shortening take you before, compared with now?',
    },
  ],
};
