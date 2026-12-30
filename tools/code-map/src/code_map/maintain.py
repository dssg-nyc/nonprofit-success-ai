"""Phase 7: maintenance proposals for services. No model, no network.

Two kinds, both for a repository whose kind is `service` and for no other: a hackathon
repository is frozen and a website has no maintainer to ask.

- Fixed checks, from the inventory entry and the repository's files.jsonl.
- What the service's reviewed profile says to improve (its `What to improve` section,
  written in a maintainer's session and approved by a person). This module only copies it.

A proposal is a suggestion for a person to read: this tool files no issue anywhere. The page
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
from code_map.profile import PROFILE, improvements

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


CHECKS = (
    Check(
        "readme",
        "Add a README",
        "The repository has no README at its top level. Say what it does, who it was built for, "
        "how to run it and whether it is still in use.",
    ),
    Check(
        "description",
        "Add a description on GitHub",
        "The repository has no description, so it shows as a bare name in the organization's "
        "list and in the code map. One sentence in the repository's About box is enough.",
    ),
    Check(
        "license",
        "Choose a license",
        "There is no license file, so nobody outside the team may reuse the code, another "
        "DSSG project included. Add a LICENSE file; the organization's other repositories use MIT.",
    ),
    Check(
        "ci",
        "Add a CI check",
        "There is no workflow under `.github/workflows/`, so nothing runs when a pull request "
        "is opened. Start with one job that installs the project and runs its build or its tests.",
    ),
    Check(
        "tests",
        "Add a first test",
        "The code map lists no test file. Start with one test of the part that would cost most "
        "if it broke without anyone noticing.",
    ),
    Check(
        "quiet",
        "Confirm it still runs, or mark it inactive",
        f"Nothing has been pushed for more than {QUIET_DAYS} days. If it is still in use, say so "
        "in the README and name who looks after it. If not, ask for it to be marked inactive in "
        "`tools/code-map/repos.yaml` of nonprofit-success-ai.",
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


def is_service(repo: dict[str, Any]) -> bool:
    return repo.get("status") == "active" and repo.get("kind") == "service"


def proposals(repo: dict[str, Any], files: list[dict[str, Any]], today: str | None) -> list[str]:
    """Ids of the checks a service fails, in the order of CHECKS. Nothing for any other repository."""
    if not is_service(repo):
        return []
    return [check.id for check in CHECKS if _found(check, repo, files, today)]


def link_maintenance(inventory: dict[str, Any], out_dir: Path) -> None:
    """Set `maintenance` on every service that has a code map, and drop it from the others."""
    today = as_of(inventory)
    for repo in inventory["repos"]:
        path = out_dir / "repos" / repo["name"] / "files.jsonl"
        if is_service(repo) and "languages_code_lines" in repo and path.exists():
            repo["maintenance"] = proposals(repo, loads_jsonl(path.read_text(encoding="utf-8")), today)
        else:
            repo.pop("maintenance", None)


def _link(repo: dict[str, Any]) -> str:
    return f"[{repo['name']}]({repo['url']})" + (" (private)" if repo["visibility"] != "public" else "")


def reviews(inventory: dict[str, Any], out_dir: Path) -> dict[str, list[str]]:
    """Per service with a profile, the items of its `What to improve` section."""
    found = {}
    for repo in inventory["repos"]:
        path = out_dir / "repos" / repo["name"] / PROFILE
        if "maintenance" in repo and path.exists():
            found[repo["name"]] = improvements(path.read_text(encoding="utf-8"))
    return found


def render_maintenance(inventory: dict[str, Any], out_dir: Path) -> str:
    """MAINTENANCE.md, from the inventory and the services' profiles."""
    repos = [repo for repo in inventory["repos"] if "maintenance" in repo]
    mapped = [repo for repo in inventory["repos"] if "languages_code_lines" in repo]
    open_ones = [repo for repo in repos if repo["maintenance"]]
    reviewed = reviews(inventory, out_dir)
    out = [
        "# Maintenance proposals",
        "",
        f"What a maintainer could fix in each service of {inventory['organization']}: a repository "
        "someone runs today. Hackathon repositories are frozen and get none; neither do websites. "
        "Generated from `inventory.json` and the services' profiles in this directory; do not edit by "
        "hand. [INDEX.md](INDEX.md) lists every repository and what it is.",
        "",
        "**Nothing here is filed anywhere.** A person reads the list, decides which proposals are "
        "worth an issue and opens it in the repository.",
        "",
        "There are two kinds. **From the review** are the improvements each service's profile names: "
        "a model read the code in a maintainer's session, every item points at the file it is about, "
        "and a person approved the profile. It is one reading of part of the code, not an audit: a "
        "maintainer should confirm each item before acting on it. **From the fixed checks** are "
        "mechanical: they see file names and the repository's settings, not behaviour, so a "
        "repository with a test file passes \"Add a first test\" whatever that test covers. Failing "
        "CI and dependencies with known vulnerabilities are not checked: the map does not read them."
        + (f" \"Quiet\" is counted back from {as_of(inventory)}, the newest push in the organization." if as_of(inventory) else ""),
        "",
        "## By service",
        "",
        "| Service | From the review | From the fixed checks |",
        "|---|---|---|",
    ]
    for repo in repos:
        items = reviewed.get(repo["name"])
        review = "no profile yet" if items is None else "not reviewed yet" if not items else f"{len(items)} below"
        titles = "; ".join(_BY_ID[check_id].title for check_id in repo["maintenance"]) or "none"
        out.append(f"| {_link(repo)} | {review} | {titles} |")
    out += [
        "",
        f"{sum(len(items) for items in reviewed.values())} improvements from reviews and "
        f"{sum(len(repo['maintenance']) for repo in repos)} from fixed checks, across {len(repos)} services "
        f"({len(open_ones)} fail at least one check).",
        "",
    ]

    if any(reviewed.values()):
        out += ["## From the review", ""]
        for repo in repos:
            if reviewed.get(repo["name"]):
                out += [f"### {_link(repo)}", "", f"From its [profile](repos/{repo['name']}/{PROFILE}). Paths are in that repository.", ""]
                out += [f"- {item}" for item in reviewed[repo["name"]]]
                out.append("")

    out += ["## From the fixed checks", ""]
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
    no_profile = [repo for repo in mapped if not repo.get("profile")]
    if no_profile:
        upkeep.append("- Mapped, with no profile yet: " + ", ".join(_link(repo) for repo in no_profile) + ".")
    no_event = [repo for repo in mapped if repo["status"] == "hackathon" and not repo.get("event")]
    if no_event:
        upkeep.append("- Hackathon repository with no event recorded: " + ", ".join(_link(repo) for repo in no_event) + ".")
    no_partner = [repo for repo in mapped if repo["status"] == "hackathon" and not repo.get("partner")]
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
