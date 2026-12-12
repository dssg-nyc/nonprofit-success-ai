import type { LibraryPrompt, PromptCategory } from './types';

/**
 * The prompt library (#82): free to every signed-in member. Each prompt gives the AI the
 * facts to work from and asks it not to invent any, uses [brackets] for what the member
 * fills in, and says what to check. No prompt asks for names or contact details of real
 * clients, donors or volunteers.
 */

export const CATEGORIES: readonly PromptCategory[] = [
  { id: 'fundraising', title: 'Fundraising & donors', summary: 'Appeals, thank-yous, donor updates and events.' },
  { id: 'grants', title: 'Grants', summary: 'Need statements, outcomes, budgets and reports to funders.' },
  { id: 'marketing', title: 'Marketing & communications', summary: 'Social posts, newsletters, press and your website.' },
  { id: 'volunteers', title: 'Volunteer engagement', summary: 'Recruiting, scheduling, thanking and keeping volunteers.' },
  { id: 'writing', title: 'Writing & editing', summary: 'Shorten, simplify, change the tone and check a draft.' },
  { id: 'operations', title: 'Operations & admin', summary: 'Procedures, policies, meetings and planning.' },
  { id: 'programs', title: 'Programs & evaluation', summary: 'Program design, surveys and measuring results.' },
  { id: 'data', title: 'Data & spreadsheets', summary: 'Formulas, cleanup, summaries and charts.' },
  { id: 'board', title: 'Board & leadership', summary: 'Board reports, agendas, recruitment and strategy.' },
];

const p = (
  category: string,
  id: string,
  title: string,
  useWhen: string,
  prompt: string,
  check: string,
): LibraryPrompt => ({ category, id, title, useWhen, prompt, check });

const FACTS_ONLY = 'Use only the facts I give you. Do not add statistics, names or claims I did not provide.';

export const PROMPTS: readonly LibraryPrompt[] = [
  // --- Fundraising & donors ------------------------------------------------
  p('fundraising', 'year-end-appeal', 'Year-end appeal letter', 'Your annual appeal is due and you have a story and results.',
    `Write a one-page year-end appeal letter from our executive director. ${FACTS_ONLY}\n\nOur mission: [mission]\nThis year’s results: [2–4 results with numbers]\nA short story (no names): [story]\nThe ask: [amount or range] for [what it funds]\nDeadline: [date]\n\nWarm and specific, not guilt-driven. End with one clear way to give: [link or method].`,
    'Every number matches your records, and the story cannot identify anyone.'),
  p('fundraising', 'thank-you-note', 'Donor thank-you note', 'A gift came in and the thank-you should go out within 48 hours.',
    'Write three short thank-you notes (under 100 words each) from [role] to a donor, each opening differently. Use placeholders [First name], [what the gift supports] and [one recent result]. Warm and specific, no clichés. Do not mention the amount.',
    'The note is accurate about what the gift will do; add the personal details yourself.'),
  p('fundraising', 'donor-update', 'Impact update with no ask', 'You want to stay in touch with donors between asks.',
    `Write a 150-word email update for our donors with no request for money. ${FACTS_ONLY}\n\nWhat happened recently: [1–2 results or milestones]\nA moment from the program (no names): [moment]\nWhat comes next: [plan]\n\nSubject line options: give three.`,
    'Results are current and nothing implies a promise you have not made.'),
  p('fundraising', 'lapsed-donor', 'Win back a lapsed donor', 'Someone gave last year but not this year.',
    'Write a short, personal "we miss you" email to a donor who gave last year but not this year. Lead with one recent result: [result]. Thank them for past support without naming the amount. Invite them to [event or visit] rather than asking for money in this email. Under 120 words, placeholders for names.',
    'Remove anyone who asked not to be contacted before you send.'),
  p('fundraising', 'event-plan', 'Fundraising event plan', 'You are planning a gala, run, house party or giving day.',
    'Help me plan a fundraising event. Type: [event type]. Date: [date]. Goal: [amount]. Budget: [amount]. Team: [roles and hours]. Give me a timeline working back from the date, a task list with an owner role for each, a simple budget outline, and three ways to reach the goal (tickets, sponsors, ask during the event).',
    'The plan fits your team’s real hours, and costs come from real quotes.'),
  p('fundraising', 'sponsor-letter', 'Business sponsorship request', 'You are asking a local business to sponsor an event or program.',
    `Write a one-page sponsorship request to a local business. ${FACTS_ONLY}\n\nWhat we are asking them to sponsor: [event or program]\nWho it reaches: [audience and numbers]\nSponsorship levels and benefits: [levels]\nWhy this business: [connection]\n\nProfessional and brief, with a clear next step.`,
    'Benefits listed are ones you can actually deliver.'),
  p('fundraising', 'giving-day-posts', 'Giving day countdown', 'You have a giving day and need messages for the week.',
    'Create a 5-day giving day plan for [date] with a goal of [amount]. For each day give: one email subject and 3-sentence body, and one social post under 280 characters. Day 1 builds awareness, days 2–4 share stories and progress, day 5 is the final push. Use placeholders for links and progress numbers.',
    'Update progress numbers with real totals before each send.'),

  // --- Grants --------------------------------------------------------------
  p('grants', 'need-statement', 'Need statement', 'A grant asks why your work is needed.',
    `Write a [word limit]-word need statement answering this funder question: "[paste question]". ${FACTS_ONLY}\n\nFacts with sources:\n- [local statistic + source]\n- [your program data]\n- [de-identified story]\n- [what makes our approach different]`,
    'Every statistic has a source you can cite and matches it exactly.'),
  p('grants', 'logic-model', 'Outcomes and logic model', 'A funder wants outcomes and how you will measure them.',
    'Our program: [activities, who, how often]. Propose a simple logic model as a table: Inputs, Activities, Outputs, Short-term outcomes, Long-term outcomes. For each outcome, one indicator a small nonprofit could realistically measure and how. Limit to 3 outcomes.',
    'Cut any outcome you do not have data to measure.'),
  p('grants', 'budget-narrative', 'Budget narrative', 'You have the budget numbers and need the explanation.',
    'Write a budget narrative for this grant budget. For each line, explain what it pays for and why it is needed, in 1–2 sentences. Do not change any number.\n\nBudget lines:\n[line item — amount — basis, e.g. 0.5 FTE coordinator at $52,000]',
    'Totals and every number match the budget exactly.'),
  p('grants', 'fit-word-limit', 'Cut to the word limit', 'Your answer is too long for the funder’s box.',
    'Shorten this answer to [number] words without losing any facts, numbers or the direct answer to the question. Show the new word count. Question: "[question]". Answer: [paste].',
    'Count the words yourself in the funder’s form; nothing essential was dropped.'),
  p('grants', 'rfp-checklist', 'RFP requirements checklist', 'You are deciding whether to apply and what it takes.',
    'Here is a request for proposals: [paste]. Make a checklist of eligibility requirements, deadline and how to submit, page or word limits, required attachments, scoring criteria, and anything that would make us ineligible. Quote the exact sentence for each item; write "not stated" rather than guessing.',
    'Check each quote against the document and confirm the deadline on the funder’s site.'),
  p('grants', 'final-report', 'Grant report to a funder', 'A report on a grant you received is due.',
    `Draft a grant report answering these questions: [paste funder’s questions]. ${FACTS_ONLY}\n\nPromised outcomes: [from the proposal]\nActual results: [numbers, including anything below target and why]\nStory (no names): [story]\nSpending summary: [summary]\n\nBe honest about shortfalls and what we learned.`,
    'Results match your program data and spending matches your books.'),
  p('grants', 'loi', 'Letter of inquiry', 'A funder asks for a short letter before a full proposal.',
    `Write a [length] letter of inquiry to [funder] for [project]. ${FACTS_ONLY}\n\nAbout us: [2–3 sentences]\nThe need: [facts]\nThe project and request: [what, amount, timeline]\nWhy this funder: [their stated priorities, from their website]`,
    'The funder’s priorities are quoted from their own current materials.'),

  // --- Marketing & communications ------------------------------------------
  p('marketing', 'social-posts', 'A week of social posts', 'You need content for Instagram, Facebook or LinkedIn.',
    'Write 5 social media posts for [platform] about [topic or campaign]. Audience: [who]. Mix: one story (no names or faces without consent), one result, one behind-the-scenes, one call to action, one thank-you. Each under [character limit], with 2–3 relevant hashtags and a suggested image idea.',
    'Any photo or story about a person has their permission.'),
  p('marketing', 'newsletter', 'Monthly newsletter', 'It is newsletter week and the page is blank.',
    `Write a 400-word email newsletter for [audience]. ${FACTS_ONLY}\n\nSections: a short welcome, [news item 1], [news item 2], one upcoming event [details], one way to help [ask]. Friendly, plain language, scannable headings. Give three subject lines.`,
    'Dates, times and links are correct on the day you send.'),
  p('marketing', 'press-release', 'Press release', 'You have news worth sharing with local media.',
    `Write a one-page press release announcing [news]. ${FACTS_ONLY}\n\nWho, what, when, where: [details]\nQuote from [role]: [the point they want to make — I will approve the wording]\nAbout us: [boilerplate]\nMedia contact: [role and how to reach — added by me]`,
    'The quoted person approves their quote before it goes out.'),
  p('marketing', 'website-about', 'Website "About" page', 'Your website copy is out of date or too long.',
    'Rewrite our About page in plain language for someone who has never heard of us. Keep it under 250 words, lead with who we help and how, then our story, then how to get involved. Use only what is in this text: [paste current copy and facts].',
    'Leadership approves anything that describes the organization publicly.'),
  p('marketing', 'story-from-notes', 'Story from program notes', 'You have a great moment from the program and want to share it.',
    'Turn these notes into a 150-word story for our newsletter. Remove every detail that could identify the person: name, age, school, neighborhood, exact dates. Keep what changed for them and how our program helped. Notes: [paste de-identified notes].',
    'Read it as a stranger: could anyone figure out who this is? If so, cut more.'),
  p('marketing', 'event-promo', 'Event promotion kit', 'You have an event and need to spread the word.',
    'Create a promotion kit for [event] on [date] at [place]. Include: a 50-word description, a 150-word description, 3 social posts, an email invitation, and a text-message reminder under 160 characters. Audience: [who]. Registration: [link].',
    'Date, time, place and accessibility details are correct everywhere.'),

  // --- Volunteer engagement ------------------------------------------------
  p('volunteers', 'role-description', 'Volunteer role description', 'You need volunteers for a specific role.',
    'Write a volunteer role description under 200 words for [role]. Details: [tasks], [time commitment], [skills needed or none], [training provided], [who they report to]. Lead with the difference the role makes, be honest about the time, and end with how to sign up: [link].',
    'Requirements (age, background check) match your policies.'),
  p('volunteers', 'recruitment-post', 'Volunteer recruitment post', 'You are recruiting on social media or a volunteer site.',
    'Write a short, warm recruitment post for volunteers to help with [activity] on [dates]. Who we need: [skills or none]. What they get: [training, experience, community]. Under 120 words, one clear call to action: [link].',
    'The time commitment is stated honestly.'),
  p('volunteers', 'shift-reminder', 'Shift reminder message', 'Volunteers forget shifts; a good reminder helps.',
    'Write a friendly reminder email and a text message (under 160 characters) for volunteers with a shift on [date] at [time] at [place]. Include what to bring, where to check in, and who to contact if they cannot come: [role and method]. Use [First name] as a placeholder.',
    'Details match the schedule for that day.'),
  p('volunteers', 'thank-volunteers', 'Thank volunteers personally', 'You want to recognize volunteers without a form letter.',
    'Give me 5 different short thank-you messages (under 60 words each) for volunteers, using placeholders [First name] and [specific thing they did]. Personal, not corporate. Then suggest 5 low-cost recognition ideas for a small nonprofit.',
    'Each message names something real the person did.'),
  p('volunteers', 'onboarding-guide', 'Volunteer welcome guide', 'New volunteers keep asking the same questions.',
    'Create a one-page welcome guide for new volunteers at [organization type]. Sections: who we are, what to expect on your first day, what to wear and bring, our key rules [list your rules], how to report a problem, and who to ask. Plain language.',
    'Safety and safeguarding rules match your actual policies.'),
  p('volunteers', 'volunteer-survey', 'Volunteer feedback survey', 'You want to know why volunteers stay or leave.',
    'Write a 6-question anonymous feedback survey for volunteers in [program or role]: 4 rating questions (feeling welcome, role clarity, training, likelihood to continue) and 2 open questions (best part, one thing to improve). Neutral wording, no leading questions.',
    'Turn off email collection so answers really are anonymous.'),

  // --- Writing & editing ---------------------------------------------------
  p('writing', 'plain-language', 'Make it plain language', 'A document is full of jargon or long sentences.',
    'Rewrite this at an 8th-grade reading level. Keep every fact and number; shorten sentences; replace jargon with everyday words; keep it the same length or shorter. Text: [paste].',
    'Nothing changed in meaning, especially numbers and eligibility rules.'),
  p('writing', 'change-tone', 'Change the tone', 'The draft is too formal, too casual or too salesy.',
    'Rewrite this to sound [warm and personal / professional / urgent but calm] for [audience]. Keep all facts. Text: [paste].',
    'It still sounds like your organization.'),
  p('writing', 'shorten', 'Shorten anything', 'You need a shorter version for a different place.',
    'Rewrite this in three versions: [50] words, [150] words and [300] words. Keep the facts the same and add nothing new. Text: [paste].',
    'The short versions say nothing the original did not.'),
  p('writing', 'review-draft', 'Review a draft before it goes out', 'Something AI-assisted is about to be sent.',
    'Review this draft as a careful editor. List (1) every factual claim that needs a source, (2) any promise or commitment, (3) anything generic or exaggerated, (4) anything that could identify a client or donor. Do not rewrite it. Draft: [paste].',
    'Fix each item with your own records before sending.'),
  p('writing', 'translate', 'Translate for the community', 'You serve people who speak another language.',
    'Translate this into [language] for [audience], in plain, warm language. Keep names of programs in English in parentheses. Flag any phrase that may not translate well. Text: [paste].',
    'A native speaker reviews it before it is shared.'),
  p('writing', 'email-reply', 'Reply to a routine email', 'You answer the same questions every week.',
    'Draft a short, friendly reply (under 120 words) to someone asking [their question, described in general terms]. Use only these facts: [hours, place, process]. Sign off as "The [Org] team".',
    'Facts like hours and addresses are current.'),

  // --- Operations & admin --------------------------------------------------
  p('operations', 'procedure', 'Write down how a task is done', 'Only one person knows how something works.',
    'Turn these rough notes into a step-by-step procedure with sections: Purpose, When, Before you start (access needed — no passwords), Steps (numbered, one action each), Common problems and fixes, Who to ask (a role). Notes: [paste].',
    'No passwords or personal data are in it; a colleague can follow it.'),
  p('operations', 'meeting-notes', 'Meeting notes to action items', 'The meeting ended and nobody is sure who does what.',
    'Turn these notes into: Decisions, Action items (owner and due date each — write "owner needed" rather than guessing), Open questions. Notes: [paste, first names or roles only].',
    'No owner or date was invented; confidential topics stay out of wide summaries.'),
  p('operations', 'policy-draft', 'Draft a policy', 'You need a written policy (AI use, remote work, expenses).',
    'Draft a one-page [policy topic] policy for a nonprofit of [size] staff in [state]. Plain language. Mark each decision leadership must make as [DECISION]. Cover: [list what it must cover].',
    'Leadership makes every [DECISION]; employment or legal topics get qualified review.'),
  p('operations', 'meeting-agenda', 'Meeting agenda', 'You want a shorter, more useful meeting.',
    'Create a [length]-minute agenda for a [team/board/partner] meeting about [topic]. Include time per item, the decision or outcome each item needs, and who leads it. Put decisions first.',
    'Times add up to the meeting length.'),
  p('operations', 'vendor-compare', 'Compare vendors or tools', 'You are choosing software, a venue or a supplier.',
    'Help me compare [options] for [need]. Make a table with: cost, what is included, limits, nonprofit discount, data privacy, and fit for a team of [size]. Use only these details I collected: [paste]. Then list questions I should ask each vendor.',
    'Prices and terms come from the vendor, not the AI.'),
  p('operations', 'job-post', 'Job or volunteer posting', 'You are hiring and need a clear, fair posting.',
    'Write a job posting for [role]: responsibilities [list], must-have qualifications [list], salary range [range], schedule and location [details], benefits [list]. Inclusive language, no unnecessary requirements, under 400 words.',
    'Salary and requirements match what leadership approved and local law.'),

  // --- Programs & evaluation -----------------------------------------------
  p('programs', 'program-plan', 'Plan a new program', 'You have an idea and need a plan.',
    'Help me plan a new program. Idea: [describe]. Who it serves: [population]. Start: [date]. Budget: [amount]. Team: [roles and hours]. Give a four-phase timeline, a task checklist with owner roles, the main risks and how to reduce them, and two simple ways to measure success.',
    'The plan fits your real capacity and budget.'),
  p('programs', 'participant-survey', 'Participant feedback survey', 'You want to hear from the people you serve.',
    'Write a 7-question participant survey for [program] at a 6th-grade reading level: 4 rating questions and 3 open questions (what helped, what was hard, what to change). Neutral wording. Also give a [language] version.',
    'A native speaker checks the translation; collect as little personal data as possible.'),
  p('programs', 'survey-themes', 'Find themes in feedback', 'You have open-ended answers to read through.',
    'Here are de-identified survey answers: [paste]. Group them into the top 5 themes, with how many answers fit each and one representative quote per theme. Note anything surprising.',
    'Remove names first, and check the themes against the answers yourself.'),
  p('programs', 'outcome-summary', 'Program results summary', 'You need a one-page summary of what the program achieved.',
    `Write a one-page program results summary for [audience]. ${FACTS_ONLY}\n\nProgram: [description]\nResults: [numbers]\nWhat we learned: [lessons]\nNext year: [plans]`,
    'Numbers match your data and the summary says "people" or "visits" correctly.'),
  p('programs', 'curriculum-outline', 'Workshop or session outline', 'You are planning a class, workshop or training.',
    'Create an outline for a [length] workshop on [topic] for [audience]. Include learning goals, a timed agenda, one activity per section, materials needed, and three questions to check understanding.',
    'Content is accurate for your field; adapt activities to your space.'),

  // --- Data & spreadsheets -------------------------------------------------
  p('data', 'formula', 'Write a spreadsheet formula', 'You need a formula and want to understand it.',
    'In Google Sheets, column [A] is [field], column [B] is [field], column [C] is [field]. Write a formula that [what you want]. Explain each part in plain English and give one way to check the answer by hand.',
    'Test the formula on a few rows you can check by eye.'),
  p('data', 'clean-list', 'Clean up a messy list', 'Names, dates or zip codes are inconsistent.',
    'My sheet has these columns and problems: [describe columns and problems — do not paste the data]. Give step-by-step instructions and formulas to fix capitalization, put dates in one format, restore 5-digit zip codes, and remove duplicates.',
    'Work on a copy, and never paste the people’s data into the AI.'),
  p('data', 'pivot-table', 'Summarize data with a pivot table', 'Your board or a funder asks "how many?".',
    'My sheet has columns [list]. I want to show [question, e.g. people served per program per quarter]. Tell me exactly how to set up a pivot table (rows, columns, values, filters) and which chart would show it best.',
    'The grand total matches your row count; "visits" and "people" are not the same.'),
  p('data', 'chart-title', 'A chart that makes one point', 'A chart for a report or slide.',
    'I want my audience to understand [one sentence]. My data: [describe columns]. Which chart type should I use, how do I set it up in Sheets, and what should the title say?',
    'The title is a sentence the data actually supports.'),
  p('data', 'dashboard-plan', 'Simple tracking dashboard', 'You want one place to see key numbers.',
    'Design a one-tab Google Sheets dashboard for a small nonprofit to track [metrics] monthly. Give the layout, formulas that pull from a data tab with columns [list], and conditional formatting to flag anything off target.',
    'Numbers on the dashboard match the data tab.'),

  // --- Board & leadership --------------------------------------------------
  p('board', 'board-report', 'Executive director board report', 'The board meeting is next week.',
    `Write a 2-page board report from the executive director. ${FACTS_ONLY}\n\nSections: highlights [list], finances [summary], programs [results], fundraising [status vs goal], challenges and asks of the board [list], upcoming dates [list].`,
    'Financial figures match the statements the treasurer will present.'),
  p('board', 'board-agenda', 'Board meeting agenda', 'You want a board meeting that decides things.',
    'Create a [length]-minute board meeting agenda with: consent agenda items [list], decisions needed [list], discussion topics [list], and reports [list]. Put decisions early, give each a time, and note what materials go out in advance.',
    'Required items (minutes, financials) for your bylaws are included.'),
  p('board', 'board-recruitment', 'Board recruitment profile', 'You are looking for new board members.',
    'Our board has these skills and backgrounds: [describe, no names]. Our strategy needs: [goals]. Suggest the 3 skill or experience gaps to recruit for, and write a short board role description including time commitment [hours] and giving expectation [if any].',
    'Expectations match your bylaws and board policies.'),
  p('board', 'strategic-plan', 'Strategic planning questions', 'You are starting a strategic plan or retreat.',
    'We are a [type] nonprofit serving [who] with a budget of [amount]. Draft 10 questions for a board and staff strategic planning retreat covering mission, the people we serve, programs, funding, staff capacity and partnerships. Then suggest a simple one-page plan template.',
    'Leadership adapts the questions to your situation.'),
  p('board', 'swot', 'SWOT analysis from your notes', 'You need a quick view of where you stand.',
    'Organize these notes into a SWOT table (strengths, weaknesses, opportunities, threats), then list the three most important things to act on. Use only what is in the notes: [paste].',
    'Every point comes from your notes, not the AI.'),
  p('board', 'hard-conversation', 'Prepare for a hard conversation', 'You need to talk with a funder, board member or partner about a problem.',
    'Help me prepare for a conversation with a [funder/board member/partner] about [situation, described generally]. Give me: the key message in two sentences, three likely questions or concerns with calm answers, and what outcome I should aim for.',
    'Facts you will state are verified; the plan fits your organization’s position.'),
];

export function promptsIn(categoryId: string): LibraryPrompt[] {
  return PROMPTS.filter((x) => x.category === categoryId);
}

/** Case-insensitive match on every word of the query, in title, use-when or prompt; optional category. */
export function filterPrompts(prompts: readonly LibraryPrompt[], query: string, categoryId: string | null): LibraryPrompt[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return prompts.filter((x) => {
    if (categoryId && x.category !== categoryId) return false;
    const hay = `${x.title} ${x.useWhen} ${x.prompt}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
