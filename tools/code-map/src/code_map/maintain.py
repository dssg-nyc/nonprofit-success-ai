"""Phase 7: maintenance proposals, from what the map already holds. No model, no network.

Each check reads the inventory entry and the repository's files.jsonl and nothing else. A
proposal is a suggestion for a person to read: this tool files no issue anywhere. The page
it writes, MAINTENANCE.md, carries an issue title and text a maintainer can paste.

"Quiet" needs a date to count from. The inventory carries no run time, so that it is the
same bytes when nothing changed; the newest push anywhere in the organization stands in.
"""

from __future__ import annotations

import datetime
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from code_map.index import loads_jsonl

MAINTENANCE_FILE = "MAINTENANCE.md"
QUIET_DAYS = 183

_README = re.compile(r"^readme(\.[a-z]+)?$", re.IGNORECASE)
_LICENSE = re.compile(r"^(licen[sc]e|copying|unlicense)([.-][A-Za-z0-9.-]+)?$", re.IGNORECASE)
_WORKFLOW = re.compile(r"^\.github/workflows/[^/]+\.ya?ml$")


@dataclass(frozen=True)
class Check:
    id: str
    title: str  # the issue title
    body: str  # the issue text
    statuses: tuple[str, ...]
    kinds: tuple[str, ...] | None = None  # None: every kind


CHECKS = (
    Check(
        "readme",
        "Add a README",
        "The repository has no README at its top level. Say what it does, who it was built for, "
        "how to run it and whether it is still in use.",
        ("active", "hackathon"),
    ),
    Check(
        "description",
        "Add a description on GitHub",
        "The repository has no description, so it shows as a bare name in the organization's "
        "list and in the code map. One sentence in the repository's About box is enough.",
        ("active", "hackathon"),
    ),
    Check(
        "license",
        "Choose a license",
        "There is no license file, so nobody outside the team may reuse the code, another "
        "DSSG project included. Add a LICENSE file; the organization's other repositories use MIT.",
        ("active", "hackathon"),
    ),
    Check(
        "ci",
        "Add a CI check",
        "There is no workflow under `.github/workflows/`, so nothing runs when a pull request "
        "is opened. Start with one job that installs the project and runs its build or its tests.",
        ("active",),
    ),
    Check(
        "tests",
        "Add a first test",
        "The code map lists no test file. Start with one test of the part that would cost most "
        "if it broke without anyone noticing.",
        ("active",),
        ("service",),
    ),
    Check(
        "quiet",
        "Confirm it still runs, or mark it inactive",
        f"Nothing has been pushed for more than {QUIET_DAYS} days. If it is still in use, say so "
        "in the README and name who looks after it. If not, ask for it to be marked inactive in "
        "`tools/code-map/repos.yaml` of nonprofit-success-ai.",
        ("active",),
        ("service", "website"),
    ),
)
_BY_ID = {check.id: check for check in CHECKS}


def as_of(inventory: dict[str, Any]) -> str | None:
    """The newest push in the organization: the date "quiet" is counted back from."""
    return max((repo["pushed_at"] for repo in inventory["repos"] if repo.get("pushed_at")), default=None)


def _found(check: Check, repo: dict[str, Any], files: list[dict[str, Any]], today: str | None) -> bool:
    top = [record["path"] for record in files if "/" not in record["path"]]
    if check.id == "readme":
        return not any(_README.match(path) for path in top)
    if check.id == "description":
        return not repo.get("description")
    if check.id == "license":
        return repo.get("license") is None and not any(_LICENSE.match(path) for path in top)
    if check.id == "ci":
        return not any(_WORKFLOW.match(record["path"]) for record in files)
    if check.id == "tests":
        return not any(record.get("work") == "tests" for record in files)
    if check.id == "quiet":
        if not today or not repo.get("pushed_at"):
            return False
        gap = datetime.date.fromisoformat(today) - datetime.date.fromisoformat(repo["pushed_at"])
        return gap.days > QUIET_DAYS
    raise ValueError(check.id)


def proposals(repo: dict[str, Any], files: list[dict[str, Any]], today: str | None) -> list[str]:
    """Ids of the checks this repository fails, in the order of CHECKS."""
    return [
        check.id
        for check in CHECKS
        if repo.get("status") in check.statuses
        and (check.kinds is None or repo.get("kind") in check.kinds)
        and _found(check, repo, files, today)
    ]


def link_maintenance(inventory: dict[str, Any], out_dir: Path) -> None:
    """Set `maintenance` on every entry that has a code map, and drop it from the others."""
    today = as_of(inventory)
    for repo in inventory["repos"]:
        path = out_dir / "repos" / repo["name"] / "files.jsonl"
        if "languages_code_lines" in repo and path.exists():
            repo["maintenance"] = proposals(repo, loads_jsonl(path.read_text(encoding="utf-8")), today)
        else:
            repo.pop("maintenance", None)


def _link(repo: dict[str, Any]) -> str:
    return f"[{repo['name']}]({repo['url']})" + (" (private)" if repo["visibility"] != "public" else "")


def render_maintenance(inventory: dict[str, Any]) -> str:
    """MAINTENANCE.md, from the inventory alone."""
    repos = [repo for repo in inventory["repos"] if "maintenance" in repo]
    open_ones = [repo for repo in repos if repo["maintenance"]]
    out = [
        "# Maintenance proposals",
        "",
        f"What a maintainer could fix in each mapped repository of {inventory['organization']}, found by "
        "fixed checks over the code map. Generated from `inventory.json` in this directory; do not "
        "edit by hand. [INDEX.md](INDEX.md) lists every repository and what it is.",
        "",
        "**Nothing here is filed anywhere.** A person reads the list, decides which proposals are "
        "worth an issue and opens it in the repository, using the title and text below. A hackathon "
        "repository is frozen, so it is only asked for a README, a description and a license: the "
        "three things someone needs before borrowing from it.",
        "",
        "The checks see file names and the repository's settings, not behaviour. A repository with a "
        "test file passes \"Add a first test\" whatever that test covers. Failing CI and dependencies "
        "with known vulnerabilities are not checked: the map does not read them."
        + (f" \"Quiet\" is counted back from {as_of(inventory)}, the newest push in the organization." if as_of(inventory) else ""),
        "",
        "## By repository",
        "",
        "| Repository | Status | Proposals |",
        "|---|---|---|",
    ]
    for repo in repos:
        status = repo["status"] + (f", {repo['kind'].replace('_', ' ')}" if repo.get("kind") else "")
        titles = "; ".join(_BY_ID[check_id].title for check_id in repo["maintenance"]) or "none"
        out.append(f"| {_link(repo)} | {status} | {titles} |")
    out += ["", f"{sum(len(repo['maintenance']) for repo in repos)} proposals across {len(open_ones)} of {len(repos)} mapped repositories.", ""]

    out += ["## By proposal", ""]
    for check in CHECKS:
        names = [repo for repo in repos if check.id in repo["maintenance"]]
        if not names:
            continue
        out += [f"### {check.title}", "", check.body, ""]
        for repo in names:
            pushed = f", last push {repo['pushed_at']}" if check.id == "quiet" and repo.get("pushed_at") else ""
            out.append(f"- {_link(repo)}{pushed}")
        out.append("")

    upkeep = []
    unconfirmed = [repo for repo in inventory["repos"] if not repo.get("status_confirmed", True)]
    if unconfirmed:
        upkeep.append("- Status proposed and not confirmed by anyone: " + ", ".join(_link(repo) for repo in unconfirmed) + ".")
    no_profile = [repo for repo in repos if not repo.get("profile")]
    if no_profile:
        upkeep.append("- Mapped, with no profile yet: " + ", ".join(_link(repo) for repo in no_profile) + ".")
    no_event = [repo for repo in repos if repo["status"] == "hackathon" and not repo.get("event")]
    if no_event:
        upkeep.append("- Hackathon repository with no event recorded: " + ", ".join(_link(repo) for repo in no_event) + ".")
    no_partner = [repo for repo in repos if repo["status"] == "hackathon" and not repo.get("partner")]
    if no_partner:
        upkeep.append("- Hackathon repository with no partner recorded: " + ", ".join(_link(repo) for repo in no_partner) + ".")
    if upkeep:
        out += [
            "## Upkeep of the map itself",
            "",
            "Fixed in `tools/code-map/repos.yaml` or in a profile session, not in the repository named.",
            "",
            *upkeep,
            "",
        ]
    return "\n".join(out).rstrip("\n") + "\n"
