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
