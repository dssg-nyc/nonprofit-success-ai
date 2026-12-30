# stop-super-speeders-hackathon
Profiled: 2026-12-30 at commit 4ad8f11a56c1. Status: hackathon.

## The problem
Families for Safe Streets and DSSG NYC asked teams to simulate the data system behind a New York State bill that would require a speed limiter (an Intelligent Speed Assistance device) for a driver with 11 or more points in 24 months, or a vehicle with 16 or more speed-camera tickets in 12 months. The brief in `README.md` asks for an end-to-end system that ingests historical ticket data, merges new data without duplicates, lists the driver licences and plates over each threshold, shows them in a dashboard and emails the list as a CSV. The same file holds the day's schedule and the organizers' checklist.

## The data
Eight public files of New York City speed-camera and traffic violations, fetched over HTTP by the second cell of `notebooks/Hackathon.ipynb`: two historical Parquet files and, for each of the two subjects, three smaller test files in JSON and CSV. The notebook saves them to a local folder that is not in the repository and exposes each as a DuckDB view. One file ships with the repository, `seeds/point_values.csv`, which the notebook's third cell registers as a table. Nothing in the notebook cleans the data.

## How it was solved
This repository is the starter kit handed to teams, not a team's solution.

1. Setup instructions for participants, using uv: `notebooks/README.md`, with the dependencies in `pyproject.toml`.
2. A helper class around DuckDB, defined in the first cell of `notebooks/Hackathon.ipynb`: it connects, registers Parquet, CSV and JSON files as views, runs a query into a Polars data frame, and exports a result as CSV, JSON or Parquet.
3. Download with three retries and a local cache, then example queries that count and preview the historical tables: later cells of `notebooks/Hackathon.ipynb`.
4. A runner that executes every SQL file in `notebooks/sql/` in name order, exports each result and registers it as a table: the last cell of `notebooks/Hackathon.ipynb`. The two files there, `notebooks/sql/test.sql` and `notebooks/sql/who.sql`, are the same placeholder query.

## What was delivered
The brief and a working starter notebook, `notebooks/Hackathon.ipynb`. The threshold lists, the dashboard and the email alert that `README.md` asks for are not in this repository.

## What you can borrow
- A notebook-sized DuckDB wrapper that turns local or downloaded Parquet, CSV and JSON files into SQL views: `notebooks/Hackathon.ipynb`, first cell. Copy the class into a module; it builds SQL from file paths and table names with string formatting, so use it only with names you control.
- A download-and-cache function with retries for a list of public files: `notebooks/Hackathon.ipynb`, first cell. Change the base address and the file list.
- A small SQL pipeline: drop numbered SQL files into a folder and each becomes an exported file and a queryable table, as `notebooks/sql/` shows. Later files can read earlier results only if their names sort after them.
- A hackathon brief with deliverables, a day schedule and a preparation checklist: `README.md`. Replace the problem statement and keep the structure.

## What it does not show
No team's solution, so nothing here shows how the thresholds were computed or whether any result was checked. The setup section of the main README is empty and points nowhere. The repository has no tests.
