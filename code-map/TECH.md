# What dssg-nyc builds with

Which repositories use which technology, for the 12 repositories that have a code map. Generated from `inventory.json` in this directory; do not edit by hand. [INDEX.md](INDEX.md) lists every repository and what it is.

A repository uses a technology when one of its files imports the package, or when a file that only that technology needs is present (a workflow file, a `vercel.json`). The count is the number of files that show it, so a large count means the technology is central and a count of one may be a single script. An import is not proof of use: a file can set a client up and never call it, and the repository's profile says so where it was noticed. The reverse also holds: a library loaded from a script address, or a service called over plain HTTP with no package, does not appear here, so for open data and maps also search the profiles. The names and the packages behind them are set in `tools/code-map/rules/tech.yaml`. A package that file does not name is not here: search `edges.jsonl` across `repos/` for its `to_package`.

To see how a repository uses a technology, open its directory and search `edges.jsonl` for the package, or read its profile where [INDEX.md](INDEX.md) links one.

## By technology

### Model SDKs and AI services

| Technology | Repositories |
|---|---|
| Anthropic SDK | [grantpilot-ai](repos/grantpilot-ai/) (15 files), [FOIA-Fluent](repos/FOIA-Fluent/) (6 files) |
| Google Gen AI SDK | [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (1 file), [fss-superspeeder-policy-tracker](repos/fss-superspeeder-policy-tracker/) (1 file, private) |
| Firecrawl | [grantpilot-ai](repos/grantpilot-ai/) (1 file) |
| Tavily search | [FOIA-Fluent](repos/FOIA-Fluent/) (7 files) |
| Vercel AI SDK | [nonprofit-success-ai](repos/nonprofit-success-ai/) (3 files) |
| Voyage embeddings | [grantpilot-ai](repos/grantpilot-ai/) (1 file) |

### Data stores and auth

| Technology | Repositories |
|---|---|
| Supabase | [nonprofit-success-ai](repos/nonprofit-success-ai/) (49 files), [grantpilot-ai](repos/grantpilot-ai/) (31 files), [FOIA-Fluent](repos/FOIA-Fluent/) (27 files), [KAVI-datathon](repos/KAVI-datathon/) (6 files) |
| DuckDB | [stop-super-speeders-hackathon](repos/stop-super-speeders-hackathon/) (1 file) |
| Upstash Redis | [grantpilot-ai](repos/grantpilot-ai/) (2 files) |

### Web frameworks

| Technology | Repositories |
|---|---|
| Vite | [datadiplomats-website](repos/datadiplomats-website/) (2 files), [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (2 files), [fss-superspeeder-policy-tracker](repos/fss-superspeeder-policy-tracker/) (2 files, private), [lescc-hackathon](repos/lescc-hackathon/) (2 files), [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (1 file), [nonprofit-success-ai](repos/nonprofit-success-ai/) (1 file) |
| Express | [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (1 file), [fss-superspeeder-policy-tracker](repos/fss-superspeeder-policy-tracker/) (1 file, private) |
| Next.js | [grantpilot-ai](repos/grantpilot-ai/) (60 files), [FOIA-Fluent](repos/FOIA-Fluent/) (31 files) |
| FastAPI | [FOIA-Fluent](repos/FOIA-Fluent/) (14 files) |
| Streamlit | [dssg-volunteer-dash](repos/dssg-volunteer-dash/) (1 file) |

### Interface

| Technology | Repositories |
|---|---|
| React | [nonprofit-success-ai](repos/nonprofit-success-ai/) (70 files), [FOIA-Fluent](repos/FOIA-Fluent/) (34 files), [grantpilot-ai](repos/grantpilot-ai/) (32 files), [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (24 files), [datadiplomats-website](repos/datadiplomats-website/) (20 files), [lescc-hackathon](repos/lescc-hackathon/) (17 files), [fss-superspeeder-policy-tracker](repos/fss-superspeeder-policy-tracker/) (13 files, private), [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (6 files) |
| Tailwind CSS | [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (1 file), [fss-superspeeder-policy-tracker](repos/fss-superspeeder-policy-tracker/) (1 file, private), [grantpilot-ai](repos/grantpilot-ai/) (1 file), [nonprofit-success-ai](repos/nonprofit-success-ai/) (1 file) |
| React Router | [nonprofit-success-ai](repos/nonprofit-success-ai/) (34 files), [datadiplomats-website](repos/datadiplomats-website/) (22 files), [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (15 files) |
| TanStack Query | [grantpilot-ai](repos/grantpilot-ai/) (13 files) |
| three.js | [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (2 files) |
| Zustand | [grantpilot-ai](repos/grantpilot-ai/) (2 files) |

### Maps and charts

| Technology | Repositories |
|---|---|
| Matplotlib | [lescc-hackathon](repos/lescc-hackathon/) (2 files), [KAVI-datathon](repos/KAVI-datathon/) (1 file) |
| D3 | [FOIA-Fluent](repos/FOIA-Fluent/) (2 files) |
| GeoPandas / Shapely | [lescc-hackathon](repos/lescc-hackathon/) (2 files) |
| ggplot2 | [lescc-hackathon](repos/lescc-hackathon/) (1 file) |
| Mapbox / MapLibre | [lescc-hackathon](repos/lescc-hackathon/) (1 file) |
| Plotly | [dssg-volunteer-dash](repos/dssg-volunteer-dash/) (1 file) |
| react-simple-maps | [FOIA-Fluent](repos/FOIA-Fluent/) (1 file) |
| Recharts | [FOIA-Fluent](repos/FOIA-Fluent/) (6 files) |
| sf (R) | [lescc-hackathon](repos/lescc-hackathon/) (1 file) |

### Data preparation

| Technology | Repositories |
|---|---|
| pandas | [lescc-hackathon](repos/lescc-hackathon/) (8 files), [KAVI-datathon](repos/KAVI-datathon/) (6 files), [dssg-volunteer-dash](repos/dssg-volunteer-dash/) (1 file) |
| NumPy | [lescc-hackathon](repos/lescc-hackathon/) (4 files), [KAVI-datathon](repos/KAVI-datathon/) (1 file) |
| PDF reading | [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (2 files), [KAVI-datathon](repos/KAVI-datathon/) (1 file) |
| RSS feeds | [FOIA-Fluent](repos/FOIA-Fluent/) (1 file), [grantpilot-ai](repos/grantpilot-ai/) (1 file) |
| Google API client | [dssg-volunteer-dash](repos/dssg-volunteer-dash/) (1 file) |
| NYC Open Data (Socrata) | [lescc-hackathon](repos/lescc-hackathon/) (1 file) |
| Polars | [stop-super-speeders-hackathon](repos/stop-super-speeders-hackathon/) (1 file) |
| tidyverse | [lescc-hackathon](repos/lescc-hackathon/) (1 file) |

### Services

| Technology | Repositories |
|---|---|
| Calendly | [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (1 file) |
| Formspree | [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (1 file) |
| Inngest | [grantpilot-ai](repos/grantpilot-ai/) (2 files) |
| Resend email | [grantpilot-ai](repos/grantpilot-ai/) (5 files) |
| Sentry | [grantpilot-ai](repos/grantpilot-ai/) (5 files) |
| Stripe | [grantpilot-ai](repos/grantpilot-ai/) (2 files) |

### Hosting and CI

| Technology | Repositories |
|---|---|
| Vercel | [FOIA-Fluent](repos/FOIA-Fluent/) (2 files), [nonprofit-success-ai](repos/nonprofit-success-ai/) (2 files), [datadiplomats-website](repos/datadiplomats-website/) (1 file), [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) (1 file), [grantpilot-ai](repos/grantpilot-ai/) (1 file), [KAVI-datathon](repos/KAVI-datathon/) (1 file), [lescc-hackathon](repos/lescc-hackathon/) (1 file) |
| GitHub Actions | [nonprofit-success-ai](repos/nonprofit-success-ai/) (3 files), [datadiplomats-website](repos/datadiplomats-website/) (1 file), [dssg-nyc.github.io](repos/dssg-nyc.github.io/) (1 file), [grantpilot-ai](repos/grantpilot-ai/) (1 file), [KAVI-datathon](repos/KAVI-datathon/) (1 file) |

### Testing and validation

| Technology | Repositories |
|---|---|
| Vitest | [nonprofit-success-ai](repos/nonprofit-success-ai/) (119 files), [lescc-hackathon](repos/lescc-hackathon/) (17 files), [grantpilot-ai](repos/grantpilot-ai/) (10 files) |
| Zod | [nonprofit-success-ai](repos/nonprofit-success-ai/) (41 files), [grantpilot-ai](repos/grantpilot-ai/) (1 file) |
| Playwright | [grantpilot-ai](repos/grantpilot-ai/) (3 files) |
| Pydantic | [FOIA-Fluent](repos/FOIA-Fluent/) (11 files) |
| pytest | [lescc-hackathon](repos/lescc-hackathon/) (1 file) |

## By repository

| Repository | Status | Technologies |
|---|---|---|
| [datadiplomats-website](repos/datadiplomats-website/) | active | Vite, React, React Router, Vercel, GitHub Actions |
| [dssg-nyc.github.io](repos/dssg-nyc.github.io/) | active | Vite, React, React Router, three.js, Formspree, Calendly, GitHub Actions |
| [dssg-volunteer-dash](repos/dssg-volunteer-dash/) | active | Streamlit, Plotly, pandas, Google API client |
| [FOIA-Fluent](repos/FOIA-Fluent/) | active | Anthropic SDK, Tavily search, Supabase, Next.js, FastAPI, React, react-simple-maps, D3, Recharts, RSS feeds, Vercel, Pydantic |
| [fss-superspeeder-policy-tracker](repos/fss-superspeeder-policy-tracker/) | active | Google Gen AI SDK, Vite, Express, React, Tailwind CSS |
| [grant-fundraising-ai](repos/grant-fundraising-ai/) | active |  |
| [grantpilot-ai](repos/grantpilot-ai/) | active | Anthropic SDK, Voyage embeddings, Firecrawl, Supabase, Upstash Redis, Next.js, React, Tailwind CSS, TanStack Query, Zustand, RSS feeds, Stripe, Resend email, Inngest, Sentry, Vercel, GitHub Actions, Vitest, Playwright, Zod |
| [nonprofit-success-ai](repos/nonprofit-success-ai/) | active | Vercel AI SDK, Supabase, Vite, React, React Router, Tailwind CSS, Vercel, GitHub Actions, Vitest, Zod |
| [DSSG-nyc-zaptracker](repos/DSSG-nyc-zaptracker/) | hackathon | Google Gen AI SDK, Vite, Express, React, Tailwind CSS, PDF reading, Vercel |
| [KAVI-datathon](repos/KAVI-datathon/) | hackathon | Supabase, Matplotlib, pandas, NumPy, PDF reading, Vercel, GitHub Actions |
| [lescc-hackathon](repos/lescc-hackathon/) | hackathon | Vite, React, Mapbox / MapLibre, GeoPandas / Shapely, sf (R), Matplotlib, ggplot2, pandas, NumPy, tidyverse, NYC Open Data (Socrata), Vercel, Vitest, pytest |
| [stop-super-speeders-hackathon](repos/stop-super-speeders-hackathon/) | hackathon | DuckDB, Polars |
