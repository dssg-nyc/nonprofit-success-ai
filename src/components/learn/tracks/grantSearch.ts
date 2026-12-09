import type { Track } from '../types';

export const grantSearch: Track = {
  id: 'grant-search',
  title: 'Grant search',
  summary:
    'Find funders that actually fit: a clear funding profile, searching real databases, reading a 990 or a call for proposals, and a simple pipeline so deadlines do not slip.',
  required: false,
  tools: ['Candid / Foundation Directory', 'Grants.gov', 'ProPublica Nonprofit Explorer', 'Google Sheets', 'Any AI assistant'],
  lessons: [
    {
      id: 'funding-profile',
      title: 'Write your funding profile',
      minutes: 12,
      why:
        'Searching without a clear profile wastes hours on funders who were never a fit. A one-page profile — what you do, where, for whom, at what size — makes every search faster and sharper.',
      watch: {
        steps: [
          'Gather: mission, programs, location served, populations, annual budget, the size of grant you need and what it would pay for.',
          'Ask AI to turn it into a one-page profile and a list of search keywords funders would use.',
          'Keep it in a shared Doc and use it for every search.',
        ],
      },
      tryIt: {
        prompt:
          'Turn these notes into a one-page funding profile for grant research, with headings: What we do, Where, Who we serve, Budget and grant size, What new funding would pay for. Then list 15 search keywords and subject terms a foundation database might use for work like ours. Notes: [paste your notes].',
        exampleOutput:
          'A tight page under the five headings, then keywords such as "youth literacy", "out-of-school time", "Bronx", "low-income families", "education — elementary" that you can paste into a database search.',
      },
      applyIt: [
        'Write the notes, run the prompt and edit the profile.',
        'Ask your executive director to confirm the budget and grant-size range.',
        'Save it where everyone who searches for grants can find it.',
      ],
      checkIt: [
        'Budget and numbers match your latest financials.',
        'The keywords describe what you really do, not what is trendy.',
        'Nothing in the profile is confidential.',
      ],
      reflect: 'Did the keywords turn up funders you had not found before?',
    },
    {
      id: 'search-real-databases',
      title: 'Search real databases, not the AI’s memory',
      minutes: 15,
      why:
        'AI tools will happily name foundations, deadlines and amounts — and some will be wrong or invented. Funder lists must come from real sources; AI helps you search them and sort the results.',
      watch: {
        steps: [
          'Search a real source: Candid’s Foundation Directory (often free at public libraries), Grants.gov for federal funds, your state and city grant portals, and community foundations.',
          'Never use a funder, deadline or amount from an AI answer without checking it on the funder’s own website.',
          'Ask AI to help write search queries and to sort a list you export — not to produce the list.',
        ],
      },
      tryIt: {
        prompt:
          'I will search Candid’s Foundation Directory and Grants.gov for funders for our work. Using this funding profile: [paste], suggest: 3 search strategies for each database (which filters and keywords), and the questions I should answer for each funder I find to decide if it fits. Do not name specific funders.',
        exampleOutput:
          'Strategies such as filtering by subject + geography + grant size range, searching past grantees similar to you, and federal assistance listings by keyword, followed by fit questions: Do they fund our area? Our size? Do they accept unsolicited proposals? When is the next deadline?',
      },
      applyIt: [
        'Run two of the suggested searches in a real database.',
        'Export or copy 10 possible funders into a Google Sheet with the funder’s website.',
        'Answer the fit questions for each from the funder’s own pages.',
      ],
      checkIt: [
        'Every funder on the list came from a real database or the funder’s own site.',
        'Deadlines and amounts were confirmed on the funder’s current page.',
        'Funders that say "no unsolicited proposals" are marked as such.',
      ],
      reflect: 'How many of the ten were a real fit?',
    },
    {
      id: 'read-a-990-or-rfp',
      title: 'Read a 990 or a call for proposals quickly',
      minutes: 15,
      why:
        'A foundation’s 990 shows who it really funds and how much; a call for proposals has the rules that get applications rejected. AI can summarize either, if you check the summary against the document.',
      watch: {
        steps: [
          'Get the 990 from ProPublica’s Nonprofit Explorer or Candid, and the RFP from the funder’s site.',
          'Ask AI to pull out specific things: grant sizes and recipients, or eligibility, deadlines, required attachments and scoring criteria.',
          'Open the document and check each item the summary gives you.',
        ],
      },
      tryIt: {
        prompt:
          'Here is the text of a call for proposals: [paste]. Make a checklist with: eligibility requirements, deadline and submission method, page or word limits, required attachments, how applications are scored, and any red flags that would make us ineligible. Quote the exact sentence from the document for each item.',
        exampleOutput:
          'A checklist where every line has a quote you can find in the RFP, for example: Deadline: "Applications must be submitted through the portal by 5:00 PM ET on March 3." A good answer says "not stated" instead of guessing.',
      },
      applyIt: [
        'Pick one RFP or 990 for a funder on your list.',
        'Run the prompt, then check every quote against the document.',
        'Add the deadline and the requirements to your pipeline sheet.',
      ],
      checkIt: [
        'Every item matches a sentence in the document.',
        'Anything marked "not stated" was checked by hand.',
        'You are eligible on every requirement, or you know which one you are not.',
      ],
      reflect: 'How long did reading this RFP take compared with the last one?',
    },
    {
      id: 'grant-pipeline',
      title: 'A grant pipeline that keeps deadlines',
      minutes: 12,
      why:
        'Missed deadlines and forgotten reports cost small teams real money. A simple pipeline sheet with stages and dates, set up with AI’s help, keeps everyone on the same page.',
      watch: {
        steps: [
          'Columns: funder, opportunity, amount, stage (researching, LOI, applying, submitted, awarded, declined, reporting), deadline, owner, next step.',
          'Ask AI for the layout, formulas for "days until deadline" and colour rules.',
          'Review it in a 15-minute weekly meeting.',
        ],
      },
      tryIt: {
        prompt:
          'Design a Google Sheets grant pipeline for a small nonprofit. Give me: the columns, a dropdown list for stage, a formula for days until the deadline, conditional formatting rules (red under 14 days, yellow under 30), and a second tab that totals expected funding by stage. Keep it simple enough to update in 15 minutes a week.',
        exampleOutput:
          'A one-tab layout with the columns above, =DEADLINE-TODAY() for days left, colour rules on that column, data validation for stage, and a summary tab using SUMIF by stage for requested and awarded amounts.',
      },
      applyIt: [
        'Build the sheet and move your current opportunities into it.',
        'Put a 15-minute weekly review on the team calendar.',
        'Add report due dates for grants you have already won.',
      ],
      checkIt: [
        'Every deadline was copied from the funder’s current page.',
        'Each row has an owner and a next step.',
        'The totals tab adds up to the rows.',
      ],
      reflect: 'Did the pipeline catch a deadline you might have missed?',
    },
  ],
};
