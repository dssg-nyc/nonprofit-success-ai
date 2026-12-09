import type { Track } from '../types';

export const endowmentMajorGifts: Track = {
  id: 'endowment-major-gifts',
  title: 'Endowment & major-gift writing',
  summary:
    'Write the case for long-term support: a case statement, major-gift proposals, planned-giving language and stewardship reports, with AI drafting and people making the promises.',
  required: false,
  tools: ['Google Docs', 'Your CRM', 'Any AI assistant'],
  lessons: [
    {
      id: 'case-for-support',
      title: 'A case for support you can reuse',
      minutes: 15,
      why:
        'Every major-gift conversation and endowment appeal draws on the same case: why your work matters, why now, and what a gift makes possible. Writing it once, well, saves rewriting it for every donor.',
      watch: {
        steps: [
          'Collect: the need, your track record (real results), your plan for the next 3–5 years and what it costs.',
          'Ask AI to organize it into a case statement using only what you give it.',
          'Have your executive director and board chair review it: it states what the organization promises.',
        ],
      },
      tryIt: {
        prompt:
          'Draft a 600-word case for support with these sections: The need, What we have achieved, Our plan for the next five years, What your support makes possible, Why now. Use only these facts and results: [paste]. Warm, confident, specific, no exaggeration. Mark anywhere a fact is needed that I did not give as [FACT NEEDED].',
        exampleOutput:
          'A five-section draft that uses your results with their numbers, describes the plan in concrete steps, and marks [FACT NEEDED] where, say, a cost estimate is missing instead of inventing one.',
      },
      applyIt: [
        'Collect your facts and results in one Doc.',
        'Generate the draft and fill every [FACT NEEDED].',
        'Get sign-off from leadership before it goes to any donor.',
      ],
      checkIt: [
        'Every result is accurate and current.',
        'The plan and costs match what leadership has approved.',
        'Stories about people served are de-identified and used with permission.',
      ],
      reflect: 'How many conversations or appeals can this case now support?',
    },
    {
      id: 'major-gift-proposal',
      title: 'A major-gift proposal for one donor',
      minutes: 15,
      why:
        'A major donor expects a proposal about what they care about, not a general appeal. AI can tailor your case to a donor’s interests — which you describe, without pasting their records.',
      watch: {
        steps: [
          'Describe the donor’s interests in general terms ("cares most about early literacy; values seeing results"), not their personal or financial details.',
          'Name the specific project and the amount you will ask for, decided by people, not the AI.',
          'Ask for a short proposal that connects the case to their interests.',
        ],
      },
      tryIt: {
        prompt:
          'Using our case for support [paste], draft a 2-page major-gift proposal for a donor who [general description of interests and how they like to be involved]. The ask: [amount] for [specific project]. Include: a personal opening, the project, what the gift will achieve in 12–24 months, how we will report back, and recognition options. Use placeholders for names.',
        exampleOutput:
          'A short proposal that opens with the donor’s interest, describes one project in concrete terms, lists outcomes you can measure, offers a reporting schedule and simple recognition choices, with [Donor name] placeholders.',
      },
      applyIt: [
        'Pick a donor you plan to ask in the next quarter.',
        'Write a general description of their interests — no personal details.',
        'Draft the proposal, then personalize it yourself outside the AI tool.',
      ],
      checkIt: [
        'No donor’s personal, financial or contact details went into the AI tool.',
        'The outcomes are ones you can really measure and report.',
        'The ask and recognition match your gift acceptance policy.',
      ],
      reflect: 'Did the donor respond to the parts that matched their interests?',
    },
    {
      id: 'planned-giving-language',
      title: 'Planned-giving and endowment language',
      minutes: 12,
      why:
        'Bequests and endowment gifts are often the largest a nonprofit receives, yet many small organizations never ask. AI can draft friendly, clear invitations — while legal language stays with your attorney.',
      watch: {
        steps: [
          'Use AI for the invitation and the story: why a legacy gift matters to your mission.',
          'Never use AI-written legal wording for wills, gift agreements or endowment terms. Use language your attorney has approved.',
          'Explain the difference between an endowment (invested, spends a portion) and an unrestricted gift, in plain words.',
        ],
      },
      tryIt: {
        prompt:
          'Write a 200-word newsletter piece inviting supporters to consider remembering our organization in their will. Tone: warm, respectful, no pressure. Explain in plain language what a legacy gift can do for our mission: [mission and one example]. End by inviting them to talk with [role] and noting that our sample bequest language is available on request. Do not write any legal language.',
        exampleOutput:
          'A gentle, plain-language invitation that ties a legacy gift to your mission, uses one example, and points to a conversation and to your attorney-approved bequest language rather than including any.',
      },
      applyIt: [
        'Draft a legacy-giving invitation for your newsletter or website.',
        'Ask your attorney for approved sample bequest language if you do not have it.',
        'Decide who on staff or the board answers legacy-gift questions.',
      ],
      checkIt: [
        'No legal or tax wording was written by AI.',
        'Endowment terms and policies match what your board has adopted.',
        'Your organization’s legal name and tax ID come from your official records.',
      ],
      reflect: 'Did anyone ask about legacy giving after your invitation?',
    },
    {
      id: 'stewardship-report',
      title: 'Stewardship and impact reports',
      minutes: 12,
      why:
        'Donors who see what their gift did give again, and give more. A short, honest impact report — drafted with AI from your real results — keeps major donors close.',
      watch: {
        steps: [
          'Gather results for the gift period, including what went less well.',
          'Ask AI to draft a one-page report: what the gift funded, results, a story, what is next.',
          'Report honestly: a shortfall explained well builds more trust than a vague success.',
        ],
      },
      tryIt: {
        prompt:
          'Draft a one-page stewardship report to a donor whose gift of [amount] supported [project] this year. Results: [list, including anything below target and why]. One de-identified story: [story]. Next year’s plan: [plan]. Warm and honest; include the shortfall and what we learned. Use [Donor name] as a placeholder.',
        exampleOutput:
          'A one-page report that thanks the donor, gives the results with their numbers, explains the one target you missed and what you changed, tells the story in two sentences, and invites them to see next year’s plan.',
      },
      applyIt: [
        'Pick one major donor due a report this quarter.',
        'Draft the report from your real results.',
        'Add a personal handwritten line before you send it.',
      ],
      checkIt: [
        'Results match your program data.',
        'The story cannot identify anyone.',
        'The donor’s gift restrictions were honored and described correctly.',
      ],
      reflect: 'Did this donor renew or increase their gift?',
    },
  ],
};
