# dssg-volunteer-dash
Profiled: 2026-12-30 at commit 7a1f2ea178be. Status: active. Kind: service.

## What it does
An internal dashboard for DSSG NYC staff: how many volunteers have registered, how many of them came to an event in the last year, how many come back, and an estimate of the value of hackathon hours. It reads two tabs of one Google Sheet, the volunteer registration form and the event ticket export, and draws one scrolling page of figures and charts. `docs/PRD.md` is the original brief; `README.md` gives the definitions the code now uses, which differ from the brief (a 365-day window for "active" where the brief says 90, 40 dollars an hour where it says 50).

## Stack
Python with Streamlit, pandas and Plotly, and Google's client library for Sheets: `requirements.txt`. The whole application is one module of about 1,300 lines, `src/dssg_dashboard/dashboard.py`, started by `app.py`. It is hosted on Streamlit's community cloud, with the theme set in `.streamlit/config.toml`. There is no database, no model and no build step.

## What you can borrow
- Reading a Google Sheet tab with a service account and falling back to a file in the repository when the sheet cannot be reached, with a plain message to the reader saying which source is in use and why: load_google_sheet_tab, load_input_data and summarize_fallback_reason in `src/dssg_dashboard/dashboard.py`. Change the sheet id, the tab names and the fallback files.
- Reading a setting from the environment, then the host's secrets, then a default, so the same code runs on a laptop and on the host: read_config and load_local_env_files in `src/dssg_dashboard/dashboard.py`.
- Cleaning a form export whose column names drift: find a column from a list of candidate names, parse dates in mixed formats, split multiple-choice answers into counts: find_column, parse_mixed_datetime and split_multiselect_counts in `src/dssg_dashboard/dashboard.py`.
- Written definitions of volunteer measures (activation, repeat participation, how much of all attendance comes from the two largest events) that another volunteer programme could take as they are: `README.md`, with the functions whose names begin compute_ in `src/dssg_dashboard/dashboard.py`.

## State
Working and deployed, by the address the repository gives. It has no tests and no continuous integration, and loading, cleaning, measures and layout share one file, so a change to one cannot be checked apart from the others. The dollar estimate is hackathon attendance multiplied by fixed hours and a fixed rate, both constants in `src/dssg_dashboard/dashboard.py`; hours are not recorded anywhere. The id of the source sheet is a default in the code; reading it still needs a credential. `data/raw/` holds two fallback exports, one of volunteer registrations and one of event participants. The map lists them and does not open them; `docs/PRD.md` says both tabs carry email addresses and the registration tab names, so whether those two files belong in a public repository is worth a person's check.

## What to improve
- Decide whether the two fallback exports belong in a public repository: `data/raw/volunteer_registrations.csv` and `data/raw/eventbrite_participants.csv`. The brief says the tabs they come from carry email addresses and names. If they do, replace them with a small made-up sample of the same columns and remove the originals from the history as well as from the branch.
- Split `src/dssg_dashboard/dashboard.py` into loading, cleaning, measures and layout, then test the measures first. The functions whose names begin compute_ take a table and return numbers, so they can be tested with a ten-row table and no sheet; today a change to a definition can only be checked by opening the page.
- Catch only the errors a sheet can cause. load_input_data and load_google_sheet_tab_with_fallback in `src/dssg_dashboard/dashboard.py` catch every exception, so a mistake in the loading code is reported to the reader as an unreachable sheet and the page quietly shows the old export.
- Pin the versions in `requirements.txt`. It names five packages and no versions, so the host installs whatever is newest on its next rebuild, and a pandas or Streamlit release can change or break the page with no commit here.
- Say on the page how old the figures can be. The sheet is cached for a day (the cache constant at the top of `src/dssg_dashboard/dashboard.py`), and the fallback files carry no date at all.
