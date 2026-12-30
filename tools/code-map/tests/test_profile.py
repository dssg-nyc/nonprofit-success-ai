from __future__ import annotations

import json

import pytest

from code_map.check import check
from code_map.index import dumps_jsonl
from code_map.inventory import dumps
from code_map.profile import ShowError, check_profile, header, improvements, link_profiles, show
from code_map.render import render

FILES = [
    {"path": "README.md", "language": "markdown", "loc": 3, "role": None},
    {"path": "app/main.py", "language": "python", "loc": 8, "role": None},
    {"path": "data/people.csv", "language": None, "loc": None, "role": "data", "format": "csv"},
    {"path": "notebooks/clean.ipynb", "language": "notebook", "loc": 2, "role": None},
]
HACKATHON = {"name": "demo", "status": "hackathon", "kind": None, "event": None, "indexed_commit": "a" * 40}
ACTIVE = {"name": "demo", "status": "active", "kind": "service", "event": None, "indexed_commit": "a" * 40}
WEBSITE = {**ACTIVE, "kind": "website"}

GOOD_ACTIVE = """# demo
Profiled: 2026-12-30 at commit aaaaaaaaaaaa. Status: active. Kind: service.

## What it does
Cleans rows and saves them: `app/main.py`.

## Stack
Python, run from `app/`.

## What you can borrow
- The cleaning step: `app/main.py`. Change the column names.

## State
No tests. Setup is in `README.md`.

## What to improve
- Rows with no id are dropped without a count: `app/main.py`. Log how many, so a bad file is noticed.
"""

GOOD_HACKATHON = """# demo
Profiled: 2026-12-30 at commit aaaaaaaaaaaa. Status: hackathon.

## The problem
The brief is in `README.md`.

## The data
One file of people, `data/people.csv`, cleaned in `notebooks/clean.ipynb`.

## How it was solved
1. Clean: `notebooks/clean.ipynb`.

## What was delivered
A script, `app/main.py`.

## What you can borrow
- The cleaning notebook: `notebooks/clean.ipynb`. Point it at your own file.

## What it does not show
Whether the result was checked.
"""


def test_a_well_formed_profile_passes():
    assert check_profile(ACTIVE, GOOD_ACTIVE, FILES) == []
    assert check_profile(HACKATHON, GOOD_HACKATHON, FILES) == []


def test_only_a_service_is_reviewed():
    without = GOOD_ACTIVE.split("## What to improve")[0]
    site = without.replace("Kind: service.", "Kind: website.")
    assert check_profile(WEBSITE, site, FILES) == []
    assert any("What to improve" in p for p in check_profile(ACTIVE, without, FILES))
    assert improvements(GOOD_ACTIVE) == [
        "Rows with no id are dropped without a count: `app/main.py`. Log how many, so a bad file is noticed."
    ]
    assert improvements(without) == []


def test_improvements_are_counted_and_each_names_a_file():
    item = "- Rows with no id are dropped without a count: `app/main.py`. Log how many, so a bad file is noticed.\n"
    many = GOOD_ACTIVE.replace(item, "".join(f"- Item {n}: `app/main.py`.\n" for n in range(6)))
    assert any("'What to improve' needs one to 5 items" in p for p in check_profile(ACTIVE, many, FILES))
    bare = GOOD_ACTIVE.replace(item, "- Log more.\n")
    assert any("under 'What to improve' names no file" in p for p in check_profile(ACTIVE, bare, FILES))


def test_the_event_is_on_the_profiled_line_when_the_inventory_has_one():
    repo = {**HACKATHON, "event": "Spring Datathon"}
    assert header(repo, "2026-12-30", "a" * 40).endswith("Status: hackathon. Event: Spring Datathon.")
    assert any("differs from inventory.json" in p for p in check_profile(repo, GOOD_HACKATHON, FILES))


@pytest.mark.parametrize(
    ("old", "new", "problem"),
    [
        ("`app/main.py`. Change", "`app/gone.py`. Change", "names `app/gone.py`, which files.jsonl does not list"),
        ("Python, run from `app/`.", "Python, run with `python main.py`.", "names `python main.py`"),
        ("Python, run from `app/`.", "Python.", "section 'Stack' names no file"),
        ("- The cleaning step: `app/main.py`. Change the column names.", "- The cleaning step.", "names no file"),
        ("Kind: service.", "Kind: website.", "differs from inventory.json"),
        ("2026-12-30", "2026-13-40", "is not a date"),
        ("## Stack", "## Technology", "sections must be, in order"),
        ("# demo", "# other", "must start with `# demo`"),
        ("## State", "### Notes\n\n## State", "not a `## ` section"),
    ],
)
def test_what_a_profile_may_not_do(old, new, problem):
    assert old in GOOD_ACTIVE
    problems = check_profile(ACTIVE, GOOD_ACTIVE.replace(old, new, 1), FILES)
    assert any(problem in found for found in problems), problems


def test_borrow_items_are_counted():
    extra = "".join(f"- Item {n}: `app/main.py`.\n" for n in range(8))
    text = GOOD_ACTIVE.replace("- The cleaning step: `app/main.py`. Change the column names.\n", extra)
    assert any("one to 7 items" in p for p in check_profile(ACTIVE, text, FILES))


@pytest.fixture
def mapped(tmp_path):
    """An output directory and a checkout cache for one hackathon repository."""
    out, cache = tmp_path / "out", tmp_path / "cache"
    repo = {
        **HACKATHON, "url": "https://github.com/example-org/demo", "visibility": "public", "description": "",
        "homepage": "", "pushed_at": "2026-01-02", "languages_github": {}, "languages_code_lines": {},
    }  # fmt: skip
    inventory = {"schema_version": 1, "organization": "example-org", "repos": [repo]}
    (out / "repos" / "demo").mkdir(parents=True)
    (out / "repos" / "demo" / "files.jsonl").write_text(dumps_jsonl(FILES), encoding="utf-8")
    (out / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    root = cache / "demo@aaaaaaaaaaaa"
    (root / "app").mkdir(parents=True)
    (root / "data").mkdir()
    (root / "notebooks").mkdir()
    (root / ".code-map-ready").write_text("")
    (root / "app" / "main.py").write_text("def run():\n    return 1\n", encoding="utf-8")
    (root / "data" / "people.csv").write_text("name\nROW-jane\n", encoding="utf-8")
    (root / ".env").write_text("API_KEY=from-the-env-file\n", encoding="utf-8")
    notebook = {
        "cells": [
            {"cell_type": "markdown", "source": ["# Clean\n", "the rows"]},
            {"cell_type": "code", "source": "df = load()", "outputs": [{"text": "ROW-in-an-output"}]},
            {"cell_type": "raw", "source": "RAW-cell"},
        ]
    }
    (root / "notebooks" / "clean.ipynb").write_text(json.dumps(notebook), encoding="utf-8")
    return out, cache


def test_show_prints_a_mapped_file_and_a_notebook_without_its_outputs(mapped):
    out, cache = mapped
    assert show(out, cache, "demo", "app/main.py") == "def run():\n    return 1\n"
    cells = show(out, cache, "demo", "notebooks/clean.ipynb")
    assert "--- cell 1 (markdown) ---\n# Clean\nthe rows" in cells
    assert "--- cell 2 (code) ---\ndf = load()" in cells
    assert "ROW-in-an-output" not in cells
    assert "RAW-cell" not in cells


@pytest.mark.parametrize("path", ["data/people.csv", ".env", "../demo@aaaaaaaaaaaa/.env", "app/missing.py"])
def test_show_refuses_data_secrets_and_anything_unlisted(mapped, path):
    out, cache = mapped
    with pytest.raises(ShowError):
        show(out, cache, "demo", path)


def test_show_refuses_a_listed_path_that_is_a_link_out_of_the_checkout(mapped, tmp_path):
    out, cache = mapped
    (tmp_path / "outside.txt").write_text("OUTSIDE", encoding="utf-8")
    (cache / "demo@aaaaaaaaaaaa" / "README.md").symlink_to(tmp_path / "outside.txt")
    with pytest.raises(ShowError):
        show(out, cache, "demo", "README.md")


def test_show_needs_the_checkout_the_index_was_built_from(mapped):
    out, cache = mapped
    (cache / "demo@aaaaaaaaaaaa" / ".code-map-ready").unlink()
    with pytest.raises(ShowError, match="no checkout"):
        show(out, cache, "demo", "app/main.py")


def test_a_profile_is_linked_from_the_index_only_while_the_file_exists(mapped):
    out, _ = mapped
    inventory = json.loads((out / "inventory.json").read_text(encoding="utf-8"))
    link_profiles(inventory, out)
    assert "profile" not in inventory["repos"][0]
    assert "[Profile]" not in render(inventory)

    (out / "repos" / "demo" / "profile.md").write_text(GOOD_HACKATHON, encoding="utf-8")
    link_profiles(inventory, out)
    assert inventory["repos"][0]["profile"] == "repos/demo/profile.md"
    assert "[Profile](repos/demo/profile.md)" in render(inventory)


def test_check_reads_a_profile_and_wants_it_linked(tmp_path, source, repos_yaml, rules):
    from test_inventory import _write

    _write(tmp_path, source, repos_yaml, rules)
    assert check(tmp_path) == []
    profile = tmp_path / "repos" / "zeta-app" / "profile.md"
    profile.write_text("# zeta-app\nnot a profile\n", encoding="utf-8")
    problems = check(tmp_path)
    assert any("line 2 is not `Profiled:" in p for p in problems)
    assert any("disagree on whether there is a profile" in p for p in problems)
