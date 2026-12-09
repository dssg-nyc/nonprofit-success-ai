import type { Track } from '../types';

export const operationsPrograms: Track = {
  id: 'operations-programs',
  title: 'Operations & programs',
  summary:
    'Run the organization more smoothly: written procedures, program planning, participant surveys and policies drafted with AI and approved by people.',
  required: false,
  tools: ['Google Docs', 'Google Forms', 'Google Sheets', 'Any AI assistant'],
  lessons: [
    {
      id: 'write-a-procedure',
      title: 'Write down how a task is done',
      minutes: 12,
      why:
        'When one person knows how payroll, the food order or the newsletter works, a sick day becomes a crisis. AI turns a quick voice memo or rough notes into a clear step-by-step procedure.',
      watch: {
        steps: [
          'Talk through the task as you do it, or write rough notes — every step, every login (but never the password).',
          'Ask AI to turn it into a numbered procedure with a "before you start" list and common problems.',
          'Have someone else follow it once, and fix the steps they got stuck on.',
        ],
      },
      tryIt: {
        prompt:
          'Turn these rough notes into a clear standard operating procedure. Sections: Purpose, When it happens, Before you start (access and materials needed), Steps (numbered), Common problems and fixes, Who to ask. Keep each step to one action. Notes: [paste notes — no passwords or personal data].',
        exampleOutput:
          'A one-page procedure with short numbered steps, a "before you start" list naming systems (not passwords), two or three common problems with fixes, and a role to ask for help.',
      },
      applyIt: [
        'Pick the task that would hurt most if its owner were away.',
        'Write rough notes, generate the procedure and test it with a colleague.',
        'Save it in a shared "How we do things" folder.',
      ],
      checkIt: [
        'No passwords, account numbers or personal data are in it.',
        'Someone new could follow it without asking you.',
        'It names a role, not a person, as the contact.',
      ],
      reflect: 'Could a colleague now do this task without you?',
    },
    {
      id: 'program-plan',
      title: 'Plan a new program or event',
      minutes: 15,
      why:
        'A new program has dozens of moving parts: timeline, budget, staffing, outreach, evaluation. AI can turn your idea into a first plan and a checklist so nothing obvious gets missed.',
      watch: {
        steps: [
          'Describe the program: who it serves, what happens, when and where, your budget and team.',
          'Ask for a phased plan (planning, launch, running, review) with tasks and owners by role.',
          'Check the plan against your real capacity: AI does not know how stretched your team is.',
        ],
      },
      tryIt: {
        prompt:
          'Help me plan a new program. Idea: [describe]. Who it serves: [population]. Start date: [date]. Budget: [amount]. Team: [roles and hours available]. Give me: a timeline in four phases, a task checklist with an owner role for each, the main risks and how to reduce them, and two simple ways to measure if it worked.',
        exampleOutput:
          'A four-phase timeline working back from the start date, a checklist with owner roles, risks such as "low sign-ups" with mitigations like partnering with a school, and measures like attendance and a short end-of-program survey.',
      },
      applyIt: [
        'Run the prompt for a program or event you are planning.',
        'Cross out tasks you will not do and add what the AI could not know.',
        'Share the checklist with the team and assign real people.',
      ],
      checkIt: [
        'The timeline fits your team’s real hours.',
        'The budget covers every task in the plan.',
        'Measures use data you will actually collect.',
      ],
      reflect: 'What did the plan catch that you might have missed?',
    },
    {
      id: 'participant-survey',
      title: 'A participant survey and what it says',
      minutes: 15,
      why:
        'Funders want evidence, and participants deserve to be heard. AI helps you write fair, short survey questions and find themes in the answers — after names are removed.',
      watch: {
        steps: [
          'Keep it short, in plain language, and offer it in the languages your participants speak.',
          'Collect as little personal information as possible; make it anonymous if you can.',
          'Before asking AI to find themes, remove anything that could identify someone.',
        ],
      },
      tryIt: {
        prompt:
          'Write a 7-question participant feedback survey for [program] in plain language (6th-grade reading level). Include 4 rating questions and 3 open questions about what helped, what was hard, and what to change. Avoid leading questions. Then give me a Spanish version.',
        exampleOutput:
          'Seven short, neutral questions — "How easy was it to get to the program?", "What is one thing we should change?" — in English and Spanish, with a note to have a native speaker check the translation.',
      },
      applyIt: [
        'Build the survey in Google Forms with email collection turned off.',
        'After collecting answers, export them and delete any identifying details.',
        'Ask AI for the top themes, check them against the answers, and share one change with participants.',
      ],
      checkIt: [
        'A native speaker checked the translation.',
        'The data you gave the AI cannot identify anyone.',
        'The themes match what participants actually wrote.',
      ],
      reflect: 'What will you change because of what participants said?',
    },
    {
      id: 'draft-a-policy',
      title: 'Draft a policy for people to approve',
      minutes: 12,
      why:
        'Small organizations often lack written policies — on AI use, remote work, expense reimbursement — until they suddenly need one. AI produces a solid first draft; your leadership and, where needed, a lawyer decide what it says.',
      watch: {
        steps: [
          'Say what the policy must cover, your size and your state, and what you already do in practice.',
          'Ask for a short draft in plain language, with the decisions leadership must make marked clearly.',
          'Have it reviewed by leadership, and by an employment lawyer for anything touching staff rights or pay.',
        ],
      },
      tryIt: {
        prompt:
          'Draft a 1-page AI use policy for a small nonprofit of [size] staff in [state]. Cover: approved tools, what data must never be entered (client, donor, volunteer and staff personal information), when a person must review AI output, disclosure to funders and the public, and who to ask. Mark each decision our leadership needs to make as [DECISION]. Plain language.',
        exampleOutput:
          'A one-page plain-language draft covering each point, with [DECISION] marks such as "Approved tools: [DECISION — list tools with a data agreement]" and "Disclosure: [DECISION]".',
      },
      applyIt: [
        'Pick a policy your organization is missing.',
        'Generate the draft and list every [DECISION] for leadership.',
        'Schedule the review and record the date it was approved.',
      ],
      checkIt: [
        'Every [DECISION] was made by the right person.',
        'Anything about employment law or pay was reviewed by a qualified person.',
        'Staff know where to find it and who to ask.',
      ],
      reflect: 'Which policy will you finish this month?',
    },
  ],
};
