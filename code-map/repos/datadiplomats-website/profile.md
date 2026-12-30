# datadiplomats-website
Profiled: 2026-12-30 at commit 79b233e30633. Status: active. Kind: website.

## What it does
The public site for the Data Diplomats Program: the programme page, workshops, a volunteer sign-up form, pages for nonprofit partners and for research, impact stories, a giving page, and the privacy, cookie and AI policies. The routes are in `src/App.jsx`. Almost all wording and links come from content files in `src/data/`, so an editor changes the site without touching components; `README.md` says which file feeds which page. The volunteer form sends each sign-up to Salesforce as a Lead and keeps nothing itself.

## Stack
React 18 and Vite, in JavaScript with no type checking, routed by React Router: `package.json`. There is no server and no database. A push to the main branch builds the site and publishes it to GitHub Pages: `.github/workflows/static.yml`. After the build, `scripts/write-route-pages.mjs` writes one HTML file per known address, and for impact stories renders the full article into it, so a deep link works on a static host and a reader or crawler gets the text before any script runs. Tests use Node's own test runner and sit in `tests/`. `vercel.json` configures a second host; which of the two serves the live address is not stated in the files read.

## What you can borrow
- Consent before any tracking: a visitor's choice is stored in the browser, Google's tags load only after a yes, analytics and advertising are separate choices, and a browser's Global Privacy Control signal switches advertising off: `src/consent/consent.js`, with the banner in `src/components/CookieConsent.jsx`. The comments record two traps with Google's tag that cost time to find.
- A multi-step form that posts to Salesforce Web-to-Lead from a static page, with the answers-to-fields mapping as a pure function that is tested apart from the screen: `src/components/volunteerLead.js`, `src/components/VolunteerForm.jsx`, `tests/volunteerLead.test.js`. The field ids live in a content file, so another organization changes that file and the questions in `src/components/volunteerFields.js`.
- A human-check box that loads only when the visitor reaches the last step: `src/components/Recaptcha.jsx`.
- Static pages for a single-page app on a host with no rewrites, including the page title, description and sitemap entry per article: `scripts/write-route-pages.mjs` and `scripts/render-impact-pages.jsx`, with the per-page head tags in `src/components/Seo.jsx`.
- An employer-match lookup that runs entirely in the browser over a short list, so what a donor types goes nowhere: `src/giving/employerMatch.js`, tested in `tests/employerMatch.test.js`.
- Reporting a donation to an advertising account once per transaction, only with consent, from the payment provider's redirect address and with no donor details: `src/tracking/donationConversion.js`.
- A test that holds published aggregate figures to account: totals must reconcile, small counts stay suppressed, and the data file must contain no email address or private link: `tests/applicantPoolStory.test.js`. `docs/impact-stories.md` states the editorial rules the test backs.

## State
Live and maintained; the consent, tracking and impact-story code carries dated comments from late 2026. Five test files cover the form mapping, the employer lookup, the stories and one tracking module; the components themselves are untested, and the workflow that deploys does not run the tests or the linter first. The default consent preferences have every category on, and they apply once a visitor accepts; nothing loads before a choice. The advertising and analytics ids are written into the workflow and the code, which the comments say is deliberate because they are public in the page. The largest component, `src/components/DataDiplomats.jsx`, is about 750 lines. The programme's published report is a single 2,000-line page under `public/impact-report/`, kept apart from the app.
