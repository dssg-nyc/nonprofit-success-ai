"""Phase 4: the written profile of a repository, `repos/<name>/profile.md`.

A profile is drafted by a model in a maintainer's session (the `repo-profile` skill) and
approved by a person. This module is the part that is not judgment: what the skill may read
(`show`), and what a profile must look like before it can merge (`check_profile`).
"""

from __future__ import annotations

import datetime
import json
import re
from pathlib import Path
from typing import Any

from code_map.index import loads_jsonl

PROFILE = "profile.md"
MAX_BORROW = 7
MAX_IMPROVE = 5
IMPROVE = "What to improve"
SECTIONS = {
    "active": ("What it does", "Stack", "What you can borrow", "State"),
    # A service is something someone runs, so its profile is also a review: what a
    # maintainer should change next. MAINTENANCE.md lists these beside the fixed checks.
    "service": ("What it does", "Stack", "What you can borrow", "State", IMPROVE),
    "hackathon": (
        "The problem", "The data", "How it was solved", "What was delivered", "What you can borrow",
        "What it does not show",
    ),
}  # fmt: skip
# What a repository does not show is often an absence, which has no file to point at.
_NO_PATH_NEEDED = ("What it does not show",)
_PROFILED = re.compile(r"^Profiled: (\d{4}-\d{2}-\d{2}) at commit ([0-9a-f]{12})\. (.+)$")
_SPAN = re.compile(r"`([^`\n]*)`")


class ShowError(RuntimeError):
    pass


def link_profiles(inventory: dict[str, Any], out_dir: Path) -> None:
    """Record which repositories have a profile, so INDEX.md can link it. A profile that is in
    the tree has been through review: it is staged for a pull request and merged by a person."""
    for repo in inventory["repos"]:
        if (out_dir / "repos" / repo["name"] / PROFILE).exists():
            repo["profile"] = f"repos/{repo['name']}/{PROFILE}"
        else:
            repo.pop("profile", None)


def header(repo: dict[str, Any], date: str, commit: str) -> str:
    """The line under the title. Status, kind and event come from the inventory, never from the draft."""
    line = f"Profiled: {date} at commit {commit[:12]}. Status: {repo['status']}."
    if repo["status"] == "active":
        line += f" Kind: {repo['kind']}."
    elif repo.get("event"):
        line += f" Event: {repo['event']}."
    return line


def sections_for(repo: dict[str, Any]) -> tuple[str, ...]:
    if repo.get("status") == "active" and repo.get("kind") == "service":
        return SECTIONS["service"]
    return SECTIONS.get(repo.get("status"), ())


def improvements(text: str) -> list[str]:
    """The items under `What to improve`, without their `- `. Empty when there is no such section."""
    items: list[str] = []
    inside = False
    for line in text.splitlines():
        if line.startswith("## "):
            inside = line[3:].strip() == IMPROVE
        elif inside and line.startswith("- "):
            items.append(line[2:].strip())
    return items


def _cites(text: str, paths: set[str], directories: set[str]) -> tuple[list[str], list[str]]:
    """(spans that name a listed file or directory, spans that name neither)."""
    good, bad = [], []
    for span in _SPAN.findall(text):
        known = span.rstrip("/") in directories if span.endswith("/") else span in paths
        (good if known else bad).append(span)
    return good, bad


def check_profile(repo: dict[str, Any], text: str, files: list[dict[str, Any]]) -> list[str]:
    """Problems with one profile. `files` is the repository's files.jsonl."""
    name = repo["name"]
    lines = text.splitlines()
    if len(lines) < 2 or lines[0] != f"# {name}":
        return [f"{name}: profile.md must start with `# {name}` and the Profiled line"]

    problems = []
    match = _PROFILED.match(lines[1])
    if not match:
        problems.append(f"{name}: profile.md, line 2 is not `Profiled: YYYY-MM-DD at commit <12 characters>. Status: …`")
    else:
        try:
            datetime.date.fromisoformat(match.group(1))
        except ValueError:
            problems.append(f"{name}: profile.md, {match.group(1)} is not a date")
        if lines[1] != header(repo, match.group(1), match.group(2)):
            problems.append(f"{name}: profile.md, status, kind or event on line 2 differs from inventory.json")

    wanted = sections_for(repo)
    sections: dict[str, list[str]] = {}
    order = []
    current: list[str] | None = None
    for line in lines[2:]:
        if line.startswith("## "):
            order.append(line[3:].strip())
            current = sections.setdefault(order[-1], [])
        elif line.startswith("#"):
            problems.append(f"{name}: profile.md has a heading that is not a `## ` section: {line.strip()[:60]}")
        elif current is not None:
            current.append(line)
        elif line.strip():
            problems.append(f"{name}: profile.md has text between the Profiled line and the first section")
    if tuple(order) != wanted:
        problems.append(f"{name}: profile.md sections must be, in order: {', '.join(wanted)}")
        return problems

    paths = {record["path"] for record in files}
    directories = {path.rsplit("/", i)[0] for path in paths for i in range(1, path.count("/") + 1)}
    _, unknown = _cites(text, paths, directories)
    for span in sorted(set(unknown)):
        problems.append(
            f"{name}: profile.md names `{span}`, which files.jsonl does not list (backticks are for paths "
            "in the repository only; a directory ends with /)"
        )
    for title in wanted:
        body = "\n".join(sections[title])
        if not body.strip():
            problems.append(f"{name}: profile.md, section {title!r} is empty")
        elif title not in _NO_PATH_NEEDED and not _cites(body, paths, directories)[0]:
            problems.append(f"{name}: profile.md, section {title!r} names no file")

    bullets = [line for line in sections["What you can borrow"] if line.startswith("- ")]
    if not 1 <= len(bullets) <= MAX_BORROW:
        problems.append(f"{name}: profile.md, 'What you can borrow' needs one to {MAX_BORROW} items, each starting `- `")
    if any(not _cites(bullet, paths, directories)[0] for bullet in bullets):
        problems.append(f"{name}: profile.md, an item under 'What you can borrow' names no file")
    if IMPROVE in wanted:
        items = [line for line in sections[IMPROVE] if line.startswith("- ")]
        if not 1 <= len(items) <= MAX_IMPROVE:
            problems.append(f"{name}: profile.md, '{IMPROVE}' needs one to {MAX_IMPROVE} items, each starting `- `")
        if any(not _cites(item, paths, directories)[0] for item in items):
            problems.append(f"{name}: profile.md, an item under '{IMPROVE}' names no file")
    return problems


def _notebook_cells(raw: bytes) -> str:
    """Code and text cells in order. Outputs are never read, as in the indexer."""
    try:
        notebook = json.loads(raw)
    except ValueError as err:
        raise ShowError("the notebook is not valid JSON") from err
    out = []
    cells = notebook.get("cells") if isinstance(notebook, dict) else None
    for number, cell in enumerate(cells or [], start=1):
        if not isinstance(cell, dict) or cell.get("cell_type") not in ("code", "markdown"):
            continue
        source = cell.get("source", "")
        text = "".join(source) if isinstance(source, list) else str(source)
        out.append(f"--- cell {number} ({cell['cell_type']}) ---\n{text.rstrip()}\n")
    return "\n".join(out)


def show(out_dir: Path, cache: Path, name: str, path: str) -> str:
    """The text of one file of a mapped repository, for the profile skill.

    Only a file the indexer itself opened is shown: one that files.jsonl lists with a line
    count. That leaves out data files (listed, never opened) and secret and generated files
    (not listed). Reads the checkout the index was built from; no network.
    """
    inventory = json.loads((out_dir / "inventory.json").read_text(encoding="utf-8"))
    repo = next((r for r in inventory["repos"] if r["name"] == name), None)
    files_path = out_dir / "repos" / name / "files.jsonl"
    if repo is None or not files_path.exists():
        raise ShowError(f"{name} has no code map")
    record = next((r for r in loads_jsonl(files_path.read_text(encoding="utf-8")) if r["path"] == path), None)
    if record is None:
        raise ShowError(f"{path} is not listed in {name}'s files.jsonl, so it is not read")
    if record.get("loc") is None:
        what = "a data file" if record.get("role") == "data" else "not a file the indexer opens"
        raise ShowError(f"{path} is {what}: listed by path only, never read")

    root = cache / f"{name}@{repo['indexed_commit'][:12]}"
    if not (root / ".code-map-ready").exists():
        raise ShowError(f"no checkout of {name} at {repo['indexed_commit'][:12]}; run `uv run code-map index --only {name}`")
    full = root / path
    if full.is_symlink() or not full.is_file() or root.resolve() not in full.resolve().parents:
        raise ShowError(f"{path} is not a regular file in the checkout")
    raw = full.read_bytes()
    return _notebook_cells(raw) if record.get("language") == "notebook" else raw.decode("utf-8", errors="replace")
