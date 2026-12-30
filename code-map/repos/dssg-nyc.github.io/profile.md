# dssg-nyc.github.io
Profiled: 2026-12-30 at commit fc1ea7914b8a. Status: active. Kind: website.

## What it does
The public site of NYC Data Science for Social Good. Its home page is the offer to nonprofits: a technology grant of pro bono work, with a seventeen-question application at the apply address. Around that sit past projects, a portfolio, impact stories, a blog, events and the privacy, cookie and AI policies; the routes are in `src/App.jsx`. A finished application is posted to Salesforce as a Lead, the entry point that this organization's partner portal picks up. While the form's human-check key is empty, every Apply button sends the visitor to an older external form instead: `docs/grant-application-cutover.md`.

## Stack
React 18 and Vite in JavaScript, with React Router, and Three.js with GSAP for motion: `package.json`. No server and no database. A push to the main branch builds and publishes to GitHub Pages through `.github/workflows/deploy.yml`; after the build, `scripts/spa-routes.mjs` copies the page shell to every known address so a direct visit or a refresh works on a static host. Content is in `src/data/`. Tests use Node's test runner and cover only the grant application: `tests/`.

## What you can borrow
- An application form built as data: the questions, their order, the help text and a conditional follow-up are one list, and validation is a separate pure function, so both are tested without a browser: `src/components/grantApplicationSteps.js`, `src/components/grantApplicationFields.js`, `tests/grant-application.test.mjs`.
- Posting a form to Salesforce Web-to-Lead from a static page in two steps that can each be tested: answers to a Lead (`src/components/grantLead.js`), then a Lead to the form post with the organization's field ids (`src/components/webToLead.js`). The steps for switching it on, and the warning that Salesforce confirms nothing to the applicant, are in `docs/grant-application-cutover.md`.
- A deadline that is always noon on the last day of the current month in New York time, computed without a date library: `src/components/grantDeadline.js`.
- Static addresses for a single-page app on GitHub Pages, including one page per blog post read from the content file: `scripts/spa-routes.mjs`.
- A number that counts up when it scrolls into view and snaps to its value for a visitor who asked for reduced motion: `src/hooks/useCountUp.js`.
- A radial map layout computed by a pure function with seeded positions, so the drawing never jumps between renders: `src/components/workmap/layout.js`.
- A scroll position turned into camera, light and section fades through one table of keyframes: `src/components/experience/keyframes.js`, with the build notes in `HOMEPAGE_3D_EXPERIENCE.md`.

## State
Live and maintained, and mid-way through a change of purpose. `README.md` is still the text of the personal-site template the repository began from and describes a deploy command the workflow has replaced; `design.md` describes a white and blue look, while `src/App.jsx` puts every page in a navy theme. The static map shows no file importing the 3D experience in `src/components/experience/`, the work map in `src/components/workmap/`, `src/components/Home.jsx`, `src/components/ContactForm.jsx` or `src/components/SubscribeForm.jsx`, so they appear to be unused and their libraries still ship as dependencies. `src/components/DangerousElement.jsx` inserts markup and runs a script taken from blog content; that is safe only while the blog file is written by the maintainers. The deploy workflow runs no tests and no linter, and nothing but the grant application has a test.
