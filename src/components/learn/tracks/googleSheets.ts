import type { Track } from '../types';

export const googleSheets: Track = {
  id: 'google-sheets',
  title: 'Google Sheets & data',
  summary:
    'Clean up messy lists, write formulas you can explain, summarize program data and build charts for a board report, with AI as the helper.',
  required: false,
  tools: ['Google Sheets', 'Gemini in Sheets', 'Any AI assistant'],
  lessons: [
    {
      id: 'clean-a-messy-list',
      title: 'Clean a messy sign-up list',
      minutes: 12,
      why:
        'Sign-up sheets come in with names in capitals, dates in five formats and duplicate rows. Cleaning them by hand eats an afternoon. AI can write the cleanup steps, so you never have to paste the people themselves into it.',
      watch: {
        steps: [
          'Describe the columns and the problems, not the rows. "Column B has dates like 3/4, March 4 and 2026-03-04" is enough.',
          'Ask for Sheets formulas or built-in steps (Data → Data cleanup → Remove duplicates), not for the AI to clean the data.',
          'Work on a copy of the tab, so the original stays untouched.',
        ],
      },
      tryIt: {
        prompt:
          'I have a Google Sheet of event sign-ups. Columns: A first name (mixed capitals), B last name, C date signed up (mixed formats like 3/4/26, March 4 2026, 2026-03-04), D zip code (some lost the leading zero). Give me step-by-step instructions and formulas to: make names Proper Case, put all dates in one format, restore 5-digit zip codes, and remove duplicate rows. Do not ask me for the data itself.',
        exampleOutput:
          'A good answer gives =PROPER(A2) for names, =DATEVALUE() or Format → Number → Date for dates (with a warning that text dates may need =TO_DATE), =TEXT(D2,"00000") for zip codes, and points to Data → Data cleanup → Remove duplicates — all without seeing a single real row.',
      },
      applyIt: [
        'Make a copy of a real list your team keeps cleaning by hand.',
        'Describe its columns and problems to the AI, without pasting any rows.',
        'Apply the formulas in a helper column, check them, then paste values over the original column.',
      ],
      checkIt: [
        'Spot-check ten rows against the original: nothing lost, nothing merged by mistake.',
        'The row count after removing duplicates makes sense.',
        'No names, emails or phone numbers were pasted into the AI tool.',
      ],
      reflect: 'How long does this cleanup usually take your team, and how long did it take today?',
    },
    {
      id: 'formulas-you-can-explain',
      title: 'Formulas you can explain to a colleague',
      minutes: 12,
      why:
        'A formula nobody understands becomes a risk the day its author leaves. AI writes formulas quickly; the skill is asking for one you and your colleagues can read and fix.',
      watch: {
        steps: [
          'Say what you want in plain words: "count volunteers per program who did more than 10 hours".',
          'Ask for the formula and a one-line explanation of each part.',
          'Test it on three rows you can check by eye before you trust the whole column.',
        ],
      },
      tryIt: {
        prompt:
          'In Google Sheets, column A is program name, column B is volunteer hours, column C is the month. Write a formula that counts how many entries in the "Youth Tutoring" program had more than 10 hours in March. Then explain each part of the formula in plain English, and give me one way to check the answer by hand.',
        exampleOutput:
          '=COUNTIFS(A:A,"Youth Tutoring",B:B,">10",C:C,"March") — COUNTIFS counts rows that meet every condition; each pair is a column and what it must match. To check: filter the sheet by program and month and count the rows over 10 hours.',
      },
      applyIt: [
        'Pick a number you report every month that someone works out by hand.',
        'Ask the AI for a formula and an explanation, using your column names.',
        'Add the explanation as a note on the cell (Insert → Note) so the next person understands it.',
      ],
      checkIt: [
        'The formula gives the same answer as a hand count on a small filtered set.',
        'You can explain it out loud without reading the AI’s answer.',
        'Ranges cover new rows (A:A rather than A2:A100), or you know why they don’t.',
      ],
      reflect: 'Which monthly number will you no longer count by hand?',
    },
    {
      id: 'summarize-program-data',
      title: 'Summarize program data with a pivot table',
      minutes: 15,
      why:
        'Funders and boards ask the same questions: how many people, which programs, what changed since last quarter. A pivot table answers them in minutes, and AI can tell you how to build it.',
      watch: {
        steps: [
          'Remove names and contact details from the copy you summarize: a pivot table needs counts, not people.',
          'Ask the AI which rows, columns and values to use for your question.',
          'Build it with Insert → Pivot table, and compare one total with your source data.',
        ],
      },
      tryIt: {
        prompt:
          'I have a Google Sheet of program attendance with columns: date, program, site, age group, first visit (yes/no). I want to show my board how many people each program served per quarter, and how many were new. Tell me exactly how to set up a pivot table for this (rows, columns, values, filters), and suggest one chart that would show it clearly.',
        exampleOutput:
          'Rows: program. Columns: date grouped by quarter. Values: COUNTA of date (visits), plus a second pivot filtered to first visit = yes for new participants. Chart: a grouped column chart, one group per quarter. A good answer also warns that visits are not the same as unique people.',
      },
      applyIt: [
        'Copy your attendance or service data into a new file and delete name and contact columns.',
        'Ask the AI for the pivot setup for the question your board asks most.',
        'Build it, then write one sentence under the table that says what it shows.',
      ],
      checkIt: [
        'The grand total matches the number of rows in your source data.',
        'You say "visits" or "people" correctly: they are not the same number.',
        'The copy you shared has no names or contact details.',
      ],
      reflect: 'What question from your board or a funder can you now answer in minutes?',
    },
    {
      id: 'chart-for-a-board-report',
      title: 'A chart for a board report',
      minutes: 10,
      why:
        'A good chart makes one point. Most default charts make none. AI can help you choose the right chart and write the headline that tells the board what to notice.',
      watch: {
        steps: [
          'Start with the one sentence you want the board to remember.',
          'Ask the AI which chart type supports that sentence, and why.',
          'Use the sentence as the chart title, not "Q3 data".',
        ],
      },
      tryIt: {
        prompt:
          'I want my board to understand that our food pantry served 40% more families this year than last, mostly because of the new Saturday hours. I have monthly family counts for two years in Google Sheets. Which chart should I make, how do I set it up in Sheets, and what should the title say? Keep it to one chart.',
        exampleOutput:
          'A line chart with two lines (this year, last year) by month, with the title "Saturday hours helped us serve 40% more families this year" and a note marking the month Saturday hours started. A good answer advises against a pie chart and against 3D effects.',
      },
      applyIt: [
        'Pick one number from your next board report.',
        'Write the sentence you want remembered, then ask the AI for a chart that supports it.',
        'Build it in Sheets and paste it into your report or slides.',
      ],
      checkIt: [
        'The title is a sentence the data actually supports.',
        'The axis starts at zero, or you say clearly that it doesn’t.',
        'Someone who wasn’t in the room can read it without you explaining it.',
      ],
      reflect: 'Did the chart make your point faster than the table did?',
    },
  ],
};
