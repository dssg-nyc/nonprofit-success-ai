"""Phase 7: what changed between two runs, as the text of the weekly pull request.

Compares the inventory before a run with the one after it. Everything it says comes from
those two files and the profiles under the output directory; it reads nothing from GitHub.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from code_map.maintain import CHECKS, MAINTENANCE_FILE
from code_map.profile import _PROFILED, PROFILE

_TITLE = {check.id: check.title for check in CHECKS}


def _profiled_commit(out_dir: Path, name: str) -> str | None:
    path = out_dir / "repos" / name / PROFILE
    if not path.exists():
        return None
    lines = path.read_text(encoding="utf-8").splitlines()
    match = _PROFILED.match(lines[1]) if len(lines) > 1 else None
    return match.group(2) if match else None


def _section(title: str, lines: list[str]) -> list[str]:
    return [f"### {title}", "", *lines, ""] if lines else []


def weekly(
    before: dict[str, Any],
    after: dict[str, Any],
    out_dir: Path,
    carried: set[str],
    check_problems: list[str] | None = None,
) -> str:
    """The pull request's text. `check_problems` is None when the check was not run."""
    old = {repo["name"]: repo for repo in before.get("repos", [])}
    new = {repo["name"]: repo for repo in after["repos"]}

    out = [
        "Weekly refresh of the code map, opened by the `code-map` workflow. Read the changes "
        "under `code-map/`, then merge or close. Nothing outside `code-map/` is changed, no issue "
        "is filed in any repository, and no profile is written by this run.",
        "",
    ]
    if check_problems:
        out += _section("The check fails: fix before merging", [f"- {problem}" for problem in check_problems])
    elif check_problems is not None:
        out += ["`code-map check` passes on this branch.", ""]

    out += _section(
        "Not refreshed",
        [
            "This run cannot see private repositories (design doc, decision 3), so these entries "
            "are as the last maintainer's run left them: " + ", ".join(f"`{name}`" for name in sorted(carried, key=str.casefold)) + "."
        ]
        if carried
        else [],
    )
    out += _section(
        "Needs a status",
        [
            f"- `{name}` has code and no line in `tools/code-map/repos.yaml`, and no manifest."
            for name, repo in new.items()
            if repo["status"] is None
        ],
    )
    out += _section("New repositories", [f"- `{name}`: {new[name]['status'] or 'no status yet'}" for name in new if name not in old])
    out += _section("No longer in the organization", [f"- `{name}`" for name in old if name not in new])

    changed, retrospectives, moved = [], [], []
    for name, repo in new.items():
        was = old.get(name)
        if was is None:
            continue
        for key in ("status", "kind", "partner", "event", "visibility"):
            if was.get(key) != repo.get(key):
                changed.append(f"- `{name}`: {key} was {was.get(key) or 'not set'}, is now {repo.get(key) or 'not set'}")
        if repo["status"] == "inactive" and was.get("status") != "inactive" and repo.get("replaced_by"):
            retrospectives.append(
                f"- `{name}` became inactive, replaced by `{repo['replaced_by']}`. A retrospective is due: "
                "what was built, what was learned and what moved. It is written in a maintainer's session, not by this run."
            )
        if was.get("indexed_commit") != repo.get("indexed_commit") and repo.get("indexed_commit"):
            moved.append(f"- `{name}`: {(was.get('indexed_commit') or 'none')[:12]} to {repo['indexed_commit'][:12]}")
    out += _section("Status, kind, partner or event changed", changed)
    out += _section("Retrospective due", retrospectives)
    out += _section("New commits mapped", moved)

    profiles = []
    for name, repo in new.items():
        if "languages_code_lines" not in repo:
            continue
        commit = _profiled_commit(out_dir, name)
        if commit is None:
            profiles.append(f"- `{name}` has a code map and no profile.")
        elif repo.get("indexed_commit") and not repo["indexed_commit"].startswith(commit):
            profiles.append(f"- `{name}`: the profile was written at {commit}; the map is now at {repo['indexed_commit'][:12]}.")
    out += _section("Profiles to write or refresh in a session", profiles)

    fresh, closed = [], []
    for name, repo in new.items():
        was = set((old.get(name) or {}).get("maintenance") or [])
        now = set(repo.get("maintenance") or [])
        fresh += [f"- `{name}`: {_TITLE[check_id]}" for check_id in _TITLE if check_id in now - was]
        closed += [f"- `{name}`: {_TITLE[check_id]}" for check_id in _TITLE if check_id in was - now]
    total = sum(len(repo.get("maintenance") or []) for repo in new.values())
    out += _section("Maintenance proposals that are new this week", fresh)
    out += _section("Maintenance proposals that no longer apply", closed)
    out += [f"{total} maintenance proposals are open in all; see `code-map/{MAINTENANCE_FILE}`. A person decides which become issues.", ""]
    return "\n".join(out).rstrip("\n") + "\n"
