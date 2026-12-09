import type { Track } from '../types';

export const googleWorkspace: Track = {
  id: 'google-workspace',
  title: 'Google Workspace productivity',
  summary:
    'Get through email, meetings and documents faster: replies, meeting notes and action items, first drafts in Docs, and finding what you already wrote.',
  required: false,
  tools: ['Gmail', 'Google Docs', 'Google Meet', 'Google Drive', 'Gemini in Workspace'],
  lessons: [
    {
      id: 'email-replies',
      title: 'Answer routine email faster',
      minutes: 10,
      why:
        'Small teams spend hours on email that says the same things: directions, schedules, "yes, we can take your donation". AI can draft those replies in your voice, so your time goes to the emails that need you.',
      watch: {
        steps: [
          'Write down the facts the reply needs (hours, address, next steps) once, in a Doc you can reuse.',
          'Ask for a short, warm draft using only those facts. Describe the sender’s question; don’t paste their message if it holds personal details.',
          'Read every draft before sending. Never let a tool send email for you without review.',
        ],
      },
      tryIt: {
        prompt:
          'Draft a short, warm email reply (under 120 words) to someone asking how to donate gently used winter coats. Use only these facts: drop-off is Tuesday and Thursday 10am–4pm at our community room; we accept clean adult and children’s coats; we cannot accept other clothing; we can give a donation receipt on request. Sign off as "The [Org] team".',
        exampleOutput:
          'A good draft thanks them, gives the days, times and place, says what is and isn’t accepted, mentions the receipt, and stays under 120 words — with no invented details such as parking or pickup.',
      },
      applyIt: [
        'List the three questions your inbox gets most often.',
        'Write the facts for each in a Doc, then generate a reply for each and edit it until it sounds like you.',
        'Save them as Gmail templates (Settings → Advanced → Templates).',
      ],
      checkIt: [
        'Every fact in the reply is true today (hours and addresses change).',
        'It sounds like your organization, not like a company.',
        'You read it before it went out.',
      ],
      reflect: 'How many emails a week could these templates answer?',
    },
    {
      id: 'meeting-notes-and-actions',
      title: 'Meeting notes and action items',
      minutes: 12,
      why:
        'Meetings end and nobody remembers who agreed to what. AI can turn rough notes into a clear summary with owners and dates, if you check it against what was actually said.',
      watch: {
        steps: [
          'Tell people at the start if AI note-taking is on, and follow your AI use policy on recording.',
          'Ask for decisions, action items with owners and due dates, and open questions — in that order.',
          'Send the summary within a day, and ask attendees to correct anything wrong.',
        ],
      },
      tryIt: {
        prompt:
          'Turn these rough meeting notes into a summary with three headings: Decisions, Action items (owner and due date for each), Open questions. If an action has no owner or date, list it as "owner needed" rather than guessing.\n\nNotes:\n[paste your rough notes — use first names or roles only]',
        exampleOutput:
          'Decisions: move the spring gala to May 14. Action items: Sam to confirm the venue by Friday; flyer design — owner needed. Open questions: do we need a second ticket tier? A good summary never invents an owner or a date.',
      },
      applyIt: [
        'Take the notes from your last team meeting.',
        'Run the prompt, then fill any "owner needed" gaps yourself.',
        'Send it to attendees and track the action items in a shared Doc or Sheet.',
      ],
      checkIt: [
        'Each decision is one the group actually made.',
        'No owner or date was made up.',
        'Nothing confidential (staff issues, client details) is in a summary going to a wide list.',
      ],
      reflect: 'Did every action item from this meeting get done on time?',
    },
    {
      id: 'first-draft-in-docs',
      title: 'From blank page to first draft in Docs',
      minutes: 12,
      why:
        'Newsletters, program descriptions and reports all start with a blank page. AI is good at a first draft from your outline; you stay the author.',
      watch: {
        steps: [
          'Write a five-line outline first: audience, purpose, three key points, call to action.',
          'Ask for a draft from the outline, at a set length and reading level.',
          'Edit in your own words, and add the details only you know.',
        ],
      },
      tryIt: {
        prompt:
          'Write a 300-word newsletter article for our volunteers and donors. Purpose: thank them and invite them to our spring cleanup. Key points: [1. what we accomplished last season], [2. one short story, no names], [3. date, time and place of the cleanup]. Call to action: sign up with the link we will add. Plain language, about 8th-grade reading level.',
        exampleOutput:
          'A good draft opens with thanks, uses your accomplishments and story without adding numbers, gives the event details exactly, ends with a clear sign-up line and marks where the link goes — about 300 words.',
      },
      applyIt: [
        'Pick a document you need to write this week.',
        'Write the five-line outline, then generate a draft from it.',
        'Edit it, and ask a colleague to read it before it goes out.',
      ],
      checkIt: [
        'Every fact, date and number is one you supplied.',
        'Nothing in it identifies a client or participant.',
        'It still sounds like you after editing.',
      ],
      reflect: 'How much faster did you reach a draft you were happy with?',
    },
    {
      id: 'find-what-you-wrote',
      title: 'Find and reuse what you already wrote',
      minutes: 10,
      why:
        'The perfect paragraph is usually in a Drive folder somewhere: last year’s report, an old proposal. Better searching, and AI to adapt what you find, saves rewriting from scratch.',
      watch: {
        steps: [
          'Use Drive search operators: type:document, owner:me, before:2026-01-01, and quotes for exact phrases.',
          'Keep a "boilerplate" Doc with your mission, history, program descriptions and staff bios, updated once a year.',
          'Ask AI to adapt a paragraph to a new length or audience, not to write a new one.',
        ],
      },
      tryIt: {
        prompt:
          'Here is our standard program description (300 words): [paste it]. Rewrite it in three versions: 50 words for a website card, 150 words for a donor letter, and 100 words for a volunteer recruitment post. Keep all facts the same and add nothing new.',
        exampleOutput:
          'Three versions of the same facts at the three lengths, each in a tone that suits its audience — the donor letter warmer, the volunteer post more about the experience — with no new numbers or claims.',
      },
      applyIt: [
        'Start a boilerplate Doc with your three most-reused paragraphs.',
        'Generate short and long versions of each.',
        'Share the Doc with your team so everyone uses the same approved language.',
      ],
      checkIt: [
        'The shorter versions say nothing the original didn’t.',
        'The facts are still current (staff, numbers, locations).',
        'The team knows which Doc is the approved one.',
      ],
      reflect: 'How often did you rewrite these paragraphs from scratch before?',
    },
  ],
};
