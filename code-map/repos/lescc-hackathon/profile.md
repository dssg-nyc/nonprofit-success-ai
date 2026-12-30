# lescc-hackathon
Profiled: 2026-12-30 at commit 891f433a3460. Status: hackathon.

## The problem
New York City Parks asked for proposals to run a concession at Allen Street Mall on the Lower East Side for 25 years. The Lower East Side Cultural Center wanted to propose a cultural arts center where a food truck court would otherwise go, and needed evidence of what the centre would add to the neighbourhood. `README.md` sets two outputs: a story a reader can click through, one idea per screen, and a model that compares the two uses of the site on revenue, social capital and cultural capital.

## The data
All public, and kept in the repository as files that the map lists and does not open:

- The city's twice-yearly pedestrian counts, one export file in `data/`.
- Census job counts by block for 2002 to 2024, in `data/lodes/`, and the city's lot register for Manhattan by year, in `data/pluto/`.
- Dated snapshots of public interfaces in `data/external/`: restaurant inspections, cultural organizations, census population and income, and ZIP code boundaries. `scripts/lescc_data/fetch.py` writes each snapshot with the day it was pulled and the address it came from, and reads the saved copy unless asked to pull again.

Preparation is one script, `scripts/build_data.py`, with its helpers in `scripts/lescc_data/`: it never edits the raw files, writes one small file per screen of the story, and leaves a value empty when it has no source.

## How it was solved
1. Plan the story before building it: study a reference site's flow and timings, then fix the cards, their data files and the open decisions: `docs/311wrapped-journey.md`, `docs/311wrapped-motion.md`, `docs/story-cards-plan.md`.
2. Build the numbers: nearest pedestrian count station to the site (`scripts/lescc_data/foot.py`), restaurants against cultural organizations by ZIP code (`scripts/lescc_data/quiz.py`, `scripts/lescc_data/zips.py`), residents and income within half a mile, one mile and two miles of the site, with a census tract that crosses a ring counted by the share of its blocks inside (`scripts/lescc_data/rings.py`, `scripts/lescc_data/acs.py`).
3. Model the food truck court: a gravity model, written in R inside a notebook, estimates the share of visits a food court at the site would draw against a nearby market hall, given how many eateries already surround it: `notebooks/foodtruck_attractiveness_gravity.ipynb`.
4. Model the cultural centre: for four existing museums and settlement houses nearby, compare job growth in the quarter mile around each with the ring out to one mile, before and after it opened, stopping at 2019: `notebooks/cultural_anchor_attractiveness.ipynb`. A third notebook compares the pedestrian count near the site with other counted sites: `notebooks/traffic.ipynb`.
5. Tell it: a React app of ten cards, each with its own address, a headline, a caveat and its sources, ending in a reader vote: `app/src/story/config.ts`, `app/src/components/StoryShell.tsx`, `app/src/cards/`.
6. Collect the vote with no server: a script attached to a Google Sheet stores a timestamp and a choice: `scripts/google-sheet-vote/README.md`.

## What was delivered
A deployed story app (`app/`, configured for the host by `vercel.json`), the script that builds its data (`scripts/build_data.py`), three notebooks, and their charts and tables in `notebooks/outputs/`. The model `README.md` asks for, a comparison of the two uses over the 25 years of the licence, was not built as one model: the notebooks answer narrower questions, and the story's comparison card carries the caveat that it is not like for like.

## What you can borrow
- The card format for telling a partner's case from public data: one idea, one number, one caveat and a source list per screen, set in one configuration file: `app/src/story/config.ts`, with the plan that produced it in `docs/story-cards-plan.md`.
- A fetch helper that saves every public pull as a dated snapshot, so a build can be repeated without the network and every number can name its pull date: `scripts/lescc_data/fetch.py`. It drops the key from what it saves.
- Counting what lies within rings around a point, for points and for census areas: `scripts/lescc_data/geo.py` and `scripts/lescc_data/rings.py`. Change the site and the distances.
- Turning the city's wide pedestrian count file into a series for the nearest station: `scripts/lescc_data/foot.py`.
- A before-and-after comparison of an inner and an outer ring around a place that opened in a known year, using public job counts: `notebooks/cultural_anchor_attractiveness.ipynb`. The anchors, years and exclusions are a list at the top.
- An anonymous poll backed by a spreadsheet, with its limits written down: `scripts/google-sheet-vote/README.md`.
- Small tested story components, among them a count-up number and a guess-then-reveal tile set that respect a reader's reduced-motion setting: `app/src/components/CountUp.tsx`, `app/src/components/GuessTiles.tsx`.

## What it does not show
Whether the proposal was submitted or what the partner did with the work. The ring comparison has no test of whether the difference it shows is caused by the anchor, and the gravity notebook says its attractiveness measure is subjective. Parks' revenue figures are for cafés, not food trucks, and no food truck revenue was found, a gap `README.md` and `CLAUDE.md` both flag. `CLAUDE.md` and `app/README.md` describe an earlier state of the repository and were not brought up to date. The notebooks have no tests; the data helpers and the app's components do, in `scripts/tests/` and beside the components. The seven files under `app/src/data/`, which load and validate the story's data and call the vote sheet, are classed as data by the map and were not read for this profile.
