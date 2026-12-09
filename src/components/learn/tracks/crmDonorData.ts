import type { Track } from '../types';

export const crmDonorData: Track = {
  id: 'crm-donor-data',
  title: 'CRM & donor data',
  summary:
    'Keep your donor records clean and useful, and use AI on them safely: data hygiene, segments, thank-you notes and spotting lapsed donors, without exposing anyone’s details.',
  required: false,
  tools: ['Your CRM (Salesforce, Bloomerang, Little Green Light, etc.)', 'Google Sheets', 'Any AI assistant'],
  lessons: [
    {
      id: 'donor-data-hygiene',
      title: 'Donor data hygiene without pasting donors',
      minutes: 12,
      why:
        'Duplicate records, missing emails and old addresses cost you gifts and embarrass you with donors. AI can help you design the cleanup rules; the donor records themselves stay in your CRM.',
      watch: {
        steps: [
          'Donor names, contact details and gift histories are personal data. Do not paste them into an AI tool unless your AI use policy and the tool’s data agreement allow it.',
          'Describe your fields and problems instead: "we have duplicates where one record has a middle initial".',
          'Ask for matching rules and a checklist, then run them inside your CRM’s own duplicate tools.',
        ],
      },
      tryIt: {
        prompt:
          'Our donor database has about 3,000 contacts. Common problems: duplicates (same person with and without a middle initial, or with a work and home email), missing zip codes, and donors marked active who have not given in 3+ years. Without asking for any records, give me: matching rules for finding likely duplicates, a quarterly hygiene checklist, and which fields every new record should require.',
        exampleOutput:
          'A good answer suggests matching on last name + zip + first initial, and on email; reviewing matches by hand before merging; a quarterly checklist (duplicates, bounced emails, returned mail, deceased flags); and required fields such as name, one contact method and source.',
      },
      applyIt: [
        'Run the prompt with your real field names and problems.',
        'Use your CRM’s duplicate finder with the suggested rules, and review each match before merging.',
        'Put the quarterly checklist on your team calendar.',
      ],
      checkIt: [
        'No donor record was pasted into the AI tool.',
        'Every merge was reviewed by a person.',
        'You exported a backup before a bulk change.',
      ],
      reflect: 'How many duplicates did you find, and how long did the cleanup take?',
    },
    {
      id: 'segments-that-matter',
      title: 'Segments that change what you send',
      minutes: 12,
      why:
        'Sending every donor the same appeal leaves money on the table. A few simple segments — first-time, monthly, lapsed, major — let you say the right thing. AI can help you define them and draft for each.',
      watch: {
        steps: [
          'Define segments from fields you already have: first gift date, last gift date, gift count, total given.',
          'Ask AI to write the filter logic for your CRM or Sheets, not to sort your donors for you.',
          'Write one message per segment, not one per donor.',
        ],
      },
      tryIt: {
        prompt:
          'Help me define 4 donor segments for our year-end appeal using these fields: first gift date, last gift date, number of gifts, total given (lifetime). Segments: new donors this year, loyal donors (gave 3+ years in a row), lapsed donors (no gift in 13–36 months), and mid-level donors ($500–$4,999 lifetime). For each, give the exact filter rules and one sentence on what the appeal to them should emphasize.',
        exampleOutput:
          'New: first gift date in this calendar year — welcome them and show what their first gift did. Loyal: a gift in each of the last 3 years — thank them for their loyalty. Lapsed: last gift 13–36 months ago — "we miss you" plus one recent result. Mid-level: lifetime $500–$4,999 — offer a closer connection, such as a site visit.',
      },
      applyIt: [
        'Build the four filters as saved reports or views in your CRM.',
        'Note how many donors fall in each segment.',
        'Draft one paragraph per segment for your next appeal.',
      ],
      checkIt: [
        'The segments don’t overlap in a way that sends someone two appeals.',
        'The counts look right against your total donor count.',
        'Major donors still get a personal note, not a segment email.',
      ],
      reflect: 'Which segment surprised you most by its size?',
    },
    {
      id: 'thank-you-notes',
      title: 'Thank-you notes that feel personal',
      minutes: 10,
      why:
        'A prompt, specific thank-you is the best way to get a second gift, and the first thing to slip when you’re busy. AI can draft warm notes from a template you control, with the personal details added by you.',
      watch: {
        steps: [
          'Write the template with placeholders: [first name], [what the gift will do], [a recent result].',
          'Generate variations so notes don’t all read the same.',
          'Add the personal details yourself, outside the AI tool, before you send.',
        ],
      },
      tryIt: {
        prompt:
          'Write three different versions of a short thank-you note (under 100 words each) from the executive director of a small after-school program to a donor. Use placeholders [First name], [gift purpose], and [one recent result]. Warm and specific, no clichés like "your generosity knows no bounds". Do not mention the gift amount.',
        exampleOutput:
          'Three short notes that open differently (a result, a thank-you, a moment from the program), use each placeholder once, avoid fundraising clichés and end with an invitation to visit or a promise to report back.',
      },
      applyIt: [
        'Generate three versions and save them in your CRM or a shared Doc as templates.',
        'For this week’s gifts, fill in the placeholders yourself.',
        'Track how many days it takes from gift to thank-you.',
      ],
      checkIt: [
        'The note is accurate about what the gift will do.',
        'No donor details were pasted into the AI tool to write it.',
        'It follows your receipt rules (any tax language is checked separately).',
      ],
      reflect: 'How many days does a thank-you take now, compared with before?',
    },
    {
      id: 'spot-lapsed-donors',
      title: 'Spot lapsed donors before they’re gone',
      minutes: 12,
      why:
        'Most organizations lose more than half their first-time donors each year. A simple monthly report of who is about to lapse gives you time to reach out, and AI can help you plan what to say.',
      watch: {
        steps: [
          'Define "at risk": for example, gave last year but not yet this year, and 10+ months since the last gift.',
          'Build that as a saved report in your CRM and review it monthly.',
          'Ask AI to draft a short, personal check-in — a story, not another ask.',
        ],
      },
      tryIt: {
        prompt:
          'We want to reach out to donors who gave last year but not yet this year, before our year-end appeal. Suggest a 3-step outreach plan over 6 weeks (no more than one ask), and draft the first message: a short update email that shares one program result and does not ask for money. Use placeholders for names and results.',
        exampleOutput:
          'Week 1: an impact update with no ask. Week 3: an invitation to an event or a short video. Week 6: a personal year-end ask that mentions their past support. A first email of under 120 words that leads with one result and thanks them, with no donation button.',
      },
      applyIt: [
        'Build the at-risk report in your CRM using your own definition.',
        'Draft the three messages and schedule them.',
        'Mark who you contacted, so the year-end appeal can acknowledge it.',
      ],
      checkIt: [
        'Your definition of "lapsed" matches what your CRM actually stores.',
        'Nobody who asked not to be contacted is on the list.',
        'The messages share real results, not invented ones.',
      ],
      reflect: 'How many at-risk donors gave again after your outreach?',
    },
  ],
};
