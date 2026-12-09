import type { Track } from '../types';

export const presentations: Track = {
  id: 'presentations',
  title: 'Presentations',
  summary:
    'Build board decks, funder pitches and community presentations faster: an outline that makes one argument, slides that say only what you can back up, and speaker notes.',
  required: false,
  tools: ['Google Slides', 'PowerPoint', 'Any AI assistant'],
  lessons: [
    {
      id: 'outline-first',
      title: 'Outline the story before the slides',
      minutes: 12,
      why:
        'Most weak decks start in the slide tool. An outline with one argument and three supporting points takes ten minutes, and AI is a good partner for finding it.',
      watch: {
        steps: [
          'Write who is in the room and the one thing you want them to do or decide.',
          'Ask the AI for a 6–8 slide outline built around that one ask, using only facts you give it.',
          'Cut any slide that does not move the audience toward the ask.',
        ],
      },
      tryIt: {
        prompt:
          'Help me outline a 7-slide presentation. Audience: [who, e.g. our board]. What I want them to do: [the decision or ask]. Facts I can use: [3–6 facts with their sources]. Give one line per slide: the headline (a full sentence) and what goes on it. Use only my facts; mark any slide that needs a fact I have not given as NEEDS DATA.',
        exampleOutput:
          'Seven headlines that read as a story on their own ("Demand grew 30% while staffing stayed flat" → "A second site would cut the waitlist in half" → "We are asking you to approve the lease"), each slide using one of your facts, and NEEDS DATA where a number is missing rather than an invented one.',
      },
      applyIt: [
        'Pick your next presentation and write the audience and the ask.',
        'Run the prompt with your facts and edit the headlines until they read as a story.',
        'Only then open Slides or PowerPoint, one slide per headline.',
      ],
      checkIt: [
        'Reading only the headlines tells the whole story.',
        'Every number has a source you could show if asked.',
        'No slide marked NEEDS DATA was filled with a guess.',
      ],
      reflect: 'How long did it take to get from blank page to a full outline?',
    },
    {
      id: 'slides-from-outline',
      title: 'Turn the outline into clean slides',
      minutes: 12,
      why:
        'Dense slides lose the room. AI can cut your text to what fits on a slide and suggest a simple visual for each, so the audience listens to you instead of reading.',
      watch: {
        steps: [
          'One idea per slide: the headline sentence plus at most three short points or one chart.',
          'Ask the AI to shorten your text, not to add to it.',
          'Use the built-in design tools (Slides "Explore", PowerPoint Designer) for layout, and check every image is one you are allowed to use.',
        ],
      },
      tryIt: {
        prompt:
          'Here is the text I planned for one slide: [paste]. Rewrite it as a slide: a headline of 12 words or fewer that states the point, and no more than 3 bullet points of 8 words or fewer each. Then suggest one simple visual (a chart type, an icon or a photo idea) that would support it. Do not add facts.',
        exampleOutput:
          'Headline: "Saturday hours brought in 120 new families." Bullets: "Opened Saturdays in March", "Most new families work weekdays", "No extra paid staff". Visual: a line chart of families per month with March marked.',
      },
      applyIt: [
        'Take your three wordiest slides and run each through the prompt.',
        'Move the cut detail into speaker notes rather than deleting it.',
        'Look at the deck in slideshow mode from across the room.',
      ],
      checkIt: [
        'Nothing in the shorter version changes the meaning or the numbers.',
        'Photos of people are ones you have permission to use.',
        'Text is large enough to read from the back of the room.',
      ],
      reflect: 'Did anyone in the room ask about a slide because it was unclear?',
    },
    {
      id: 'speaker-notes',
      title: 'Speaker notes and rehearsal questions',
      minutes: 10,
      why:
        'Presenters lose confidence on the questions they did not expect. AI can draft speaker notes from your outline and play a skeptical board member, so you rehearse the hard questions first.',
      watch: {
        steps: [
          'Ask for short notes per slide: what to say, in about 30–45 seconds.',
          'Then ask the AI to list the five hardest questions this audience might ask.',
          'Write your own answers; check any facts in them yourself.',
        ],
      },
      tryIt: {
        prompt:
          'Here is my slide outline: [paste headlines]. Audience: [who]. 1) Write speaker notes for each slide, 3–4 sentences, conversational. 2) Then act as a skeptical member of this audience and list the 5 hardest questions they might ask, with what each question is really worried about.',
        exampleOutput:
          'Short, speakable notes per slide, then questions such as "What happens if the second grant doesn’t come through?" (worried about long-term cost) and "Why not partner with an existing site?" (worried about duplication).',
      },
      applyIt: [
        'Generate notes and questions for your next presentation.',
        'Write a two-sentence answer to each hard question.',
        'Rehearse once out loud with a timer.',
      ],
      checkIt: [
        'Your answers use real figures you can stand behind.',
        'The notes sound like you, not like a script.',
        'You fit inside your time slot.',
      ],
      reflect: 'Which question came up for real, and were you ready for it?',
    },
    {
      id: 'one-deck-many-audiences',
      title: 'One deck, many audiences',
      minutes: 10,
      why:
        'The same program gets presented to a funder, the board, volunteers and the community. AI can adapt your core deck for each audience in minutes, without changing the facts.',
      watch: {
        steps: [
          'Keep one "master" deck with your approved facts and stories.',
          'For each audience, ask what they care about most, and reorder or re-headline slides around it.',
          'Never let the adaptation change a number or a promise.',
        ],
      },
      tryIt: {
        prompt:
          'Here are the headlines of our master deck: [paste]. Suggest how to adapt it for three audiences: a foundation program officer, a community meeting of families we serve, and new volunteers. For each: which slides to keep, in what order, how to reword the headlines for that audience, and one slide to add. Keep all facts unchanged.',
        exampleOutput:
          'For the funder: lead with outcomes and cost per participant. For families: lead with what is available and how to join, in plain language. For volunteers: lead with what they will do and the difference it makes. Each list keeps the original numbers.',
      },
      applyIt: [
        'Save your current deck as the master copy.',
        'Make one adapted copy for your next different audience.',
        'Ask a colleague who knows that audience to look at it.',
      ],
      checkIt: [
        'Numbers and commitments match the master deck.',
        'Language fits the audience (no jargon for the community).',
        'Anything about the people you serve is shared with permission and cannot identify anyone.',
      ],
      reflect: 'How long did adapting the deck take compared with starting over?',
    },
  ],
};
