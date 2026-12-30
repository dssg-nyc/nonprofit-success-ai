# DSSG-nyc-zaptracker
Profiled: 2026-12-30 at commit 0b1d60cf3fc6. Status: hackathon.

## The problem
New York City publishes every zoning and land use application, but following the ones that touch affordable housing means watching a city data portal, a fortnightly PDF calendar of City Planning Commission meetings and a separate project site. This app puts those in one list: the applications now in public review whose description mentions affordable housing, which of them are on the next commission calendar, and how exposed the surrounding neighbourhood is to displacement. `metadata.json` describes it as a tracker of commission hearings; the repository does not name the partner or the event it was built for.

## The data
Nothing is stored in the repository; every source is fetched live by `server.ts`:

- The city's open data portal, four datasets: zoning applications, the tax lots each application covers, the lot register that gives a lot's census tract, and the table that maps a census tract to a neighbourhood.
- The project site's own interface, for an application's latest completed milestone.
- The commission's calendar PDF, found by trying the address for each Wednesday three weeks either side of today, with a fall back to the city's list of meeting documents.
- A displacement-risk table read as CSV from a public Google Sheet, kept in memory for 15 minutes.

Cleaning is light: a hand-written CSV parser, an application id tried with and without its leading letter, and a lot number tried in two formats before falling back to its block.

## How it was solved
1. List the candidates: ask the portal for applications in public review, then keep those whose description contains one of thirteen affordable-housing terms, at most 150: `server.ts`. The same term list is repeated for the browser in `src/lib/affordable.ts`.
2. Find what is scheduled: download the calendar PDF, read its text and its link annotations, and pull out application ids and land use review numbers with regular expressions: `server.ts`. `test-pdf-parse.js` is the script used to work out what the PDF contains.
3. Place each application: application to tax lots (the first five) to census tract to neighbourhood, then look the neighbourhood up in the displacement-risk table: `server.ts`.
4. Show it: the page loads the list, then asks for each application's neighbourhood one at a time with a short pause between requests: `src/App.tsx`. The record shapes are in `src/types.ts`.
5. Follow an application: a followed list with a status and private notes, kept in the browser's local storage, exported as JSON or copied as Markdown: `src/App.tsx` and `src/components/TrackedList.tsx`.
6. Get to the hearing: a calendar link and a calendar file for the meeting, with the commission's 2026 meeting dates written into the code: `src/lib/calendar.ts`.

## What was delivered
A working web app, deployed: an Express server that is also the Vercel function (`api/index.ts`, routed by `vercel.json`) and a React page (`src/App.tsx`). No model is called: `server.ts` sets up a Gemini client and `package.json` lists the library, but nothing in the server uses it, so the description in `metadata.json` of an AI-powered tool is not what the code does.

## What you can borrow
- A keyword screen for affordable-housing language in a project description, as a list and two functions: `src/lib/affordable.ts`. Change the terms; it matches substrings, so a short term can match inside a longer word.
- Reading a public PDF for both its text and the addresses behind its links: `server.ts`, the calendar function. Change the address pattern and the regular expressions.
- The chain from a city application id to a neighbourhood through three open datasets, with the fall backs for id and lot-number formats: `server.ts`. Useful for any New York City project that has to join a tax lot to a neighbourhood.
- A Google Calendar link and a downloadable calendar file built in the browser with no library: `src/lib/calendar.ts`. Replace the event text, which is the commission's own joining instructions.
- One Express app that runs locally with the page's dev server and on Vercel as a single function: `server.ts`, `api/index.ts` and `vercel.json`.

## What it does not show
No tests, and no check that the keyword screen finds the right applications or that the regular expressions read a calendar correctly. `README.md` is the unedited text of the tool the app was generated with and says nothing about the project, so the partner, the event and who used it are not recorded here. The 2026 meeting dates and the commission's dial-in details are fixed in the code and will go stale. Search text and the borough filter are put into the portal query without being checked.
