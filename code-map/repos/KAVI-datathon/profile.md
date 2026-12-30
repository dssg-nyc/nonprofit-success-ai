# KAVI-datathon
Profiled: 2026-12-30 at commit 160a03d3635c. Status: hackathon.

## The problem
KAVI Brooklyn and other community violence intervention organizations in New York City refer people to services, and the main directory they have is the New York Public Library's printed Connections Guide. The datathon of October 23–25 set out to turn that guide into a searchable map and directory: a visitor answers three questions (what kind of help, who it is for, where) and gets a list and a map. `README.md` states the goal and `docs/PRD.md` holds the requirements.

## The data
- The Connections Guide as a spreadsheet export of 760 rows, `data/NYPL Connections Resources.csv`, plus a second file of rows that could not be placed on a map, `data/NYPLConnections_NoMatch.csv`. The printed guide's PDF is read by the pipeline and is not in the repository.
- Cleaning, described in `docs/datathon/cleaning.md` and done by `core/pipeline/clean_guide.py`: names, addresses, ZIP codes and websites are normalized, a borough and a first service type are derived, and an ambiguous row is left blank, not guessed.
- Coordinates from two public geocoders, the city's first and the Census Bureau's for what the first cannot place: `core/pipeline/geocode.py`.
- Three reference layers for the map (libraries, health facilities, cooling sites), copied from public map services into `data/public/layers/` by `core/pipeline/reference_layers.py`.
- A side branch compares the guide with OpenStreetMap and nine public lists of service locations, and reads organizations' websites: `core/supplement/`, writing only to `data/supplement/`.

## How it was solved
1. Clean the export, then match each row to its listing in the printed guide and take the chapter, section and audiences from there: `core/pipeline/clean_guide.py`, `core/pipeline/extract_pdf.py`, `core/pipeline/match_pdf.py`, `core/pipeline/extend_with_pdf.py`.
2. Tag every service a description mentions and who each resource serves, both with keyword rules, and read a person's corrections back in from `data/review/`: `core/pipeline/extend_with_pdf.py`, `core/pipeline/tag_audiences.py`. The rules are explained in `docs/datathon/audience_matching.md`.
3. Geocode, trusting the city geocoder only when the ZIP code it returns matches the input: `core/pipeline/geocode.py`.
4. Give every row an id that survives a rebuild, kept in a committed file: `core/pipeline/resource_ids.py`.
5. Write the file the site downloads and a second file recording where each field came from: `core/pipeline/build_data.py`.
6. Check every data file against a schema before it is used: `core/pipeline/check_data.py` with the schemas in `core/schemas/`. One runner does all of this in order and skips a stage whose input is missing: `core/run.py`.
7. Serve it as a static site with no framework and no build step, filtering in the browser: `app/pages/finder.js`, `app/lib/filter.js`, `app/components/map.js`. A database holds the same rows and is read only if the file fails to load: `supabase/load_supabase.mjs`, `app/lib/resources.js`.

## What was delivered
A deployed website of four pages (landing, finder, one page per resource, privacy), the data pipeline that feeds it, and a handoff document for the team taking it over, `docs/handoff.md`. That document records what was measured: accessibility at 100 in the automated audit, the landing page loading in 1.8 seconds on a simulated phone connection, and the finder and resource page in 3.2 seconds against a target of 2. The side branch delivered findings and a queue of 706 places for a person to review, in `core/supplement/README.md`; none of it reaches the site.

## What you can borrow
- A pipeline runner in the standard library: named stages, each with its inputs, outputs and commands, skipped with a note when an input is absent: `core/run.py`. Replace the stage list.
- Schema checks for CSV, JSON and GeoJSON files without a dependency, with shared vocabularies and one schema extending another: `core/pipeline/check_data.py` and `core/schemas/`. Write one schema per file you produce.
- Stable ids for rows whose source has none: match on name and address, number repeats, and retire an id without reusing it: `core/pipeline/resource_ids.py`. Change the columns that make up the fingerprint.
- Two-step geocoding of New York City addresses with a guard against the first geocoder's silent wrong answer: `core/pipeline/geocode.py`.
- Loading a large library only when the page first needs it, from files kept in the repository: `app/lib/vendor.js`.
- The pattern of a site that reads a committed data file, so a data change is a readable diff and the site needs no server: explained in `docs/architecture.md`, with the response headers and address rewrites in `vercel.json`.
- A handoff document that lists what is deployed, how to update it, what was not tested and what still needs a decision: `docs/handoff.md`.

## What it does not show
The audience tags come from keyword rules that no person has checked; the site labels them unreviewed and `docs/datathon/audience_matching.md` says they are for demonstration only. The secondary service tags are not reviewed either. Neighbourhood search does not work, and hours, eligibility and referral details are not in the source data. The handoff document says the deployed pages were tested against a local imitation of the host, not on the host itself, that nobody had gone through the finder with a keyboard only or on a real phone, and that no one was yet named to keep the listings current. The repository does not record whether staff or clients have used the site.
