"""Phase 5: which named technologies each repository uses, by the rules in `rules/tech.yaml`.

Read from the committed files.jsonl and edges.jsonl, so it needs no checkout and no network.
TECH.md is rendered from inventory.json alone, so `code-map check` can prove the two agree.
"""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from fnmatch import fnmatchcase
from pathlib import Path
from typing import Any

import yaml

from code_map.index import loads_jsonl

TECH_FILE = "TECH.md"


@dataclass(frozen=True)
class _Technology:
    name: str
    group: str
    packages: tuple[str, ...]
    paths: tuple[re.Pattern[str], ...]


@dataclass
class TechRules:
    groups: tuple[str, ...]
    technologies: list[_Technology]

    @classmethod
    def load(cls, path: Path) -> TechRules:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
        groups = tuple(raw["groups"])
        technologies = []
        for entry in raw["technologies"]:
            if entry["group"] not in groups:
                raise ValueError(f"tech.yaml: {entry['name']} is in group {entry['group']!r}, which `groups` does not list")
            if not entry.get("packages") and not entry.get("paths"):
                raise ValueError(f"tech.yaml: {entry['name']} names no package and no path")
            technologies.append(
                _Technology(
                    entry["name"],
                    entry["group"],
                    tuple(entry.get("packages", ())),
                    tuple(re.compile(pattern) for pattern in entry.get("paths", ())),
                )
            )
        names = [technology.name for technology in technologies]
        if len(names) != len(set(names)):
            raise ValueError("tech.yaml: two technologies share a name")
        # Shown group by group, in the order `groups` gives.
        technologies.sort(key=lambda technology: groups.index(technology.group))
        return cls(groups, technologies)

    def names(self, package: str) -> bool:
        return any(fnmatchcase(package, pattern) for technology in self.technologies for pattern in technology.packages)

    def used(self, files: list[dict[str, Any]], edges: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """One record per technology the repository uses, with the number of files that show it."""
        importers: dict[str, set[str]] = defaultdict(set)
        for edge in edges:
            if edge["type"] == "import" and edge.get("to_package"):
                importers[edge["to_package"]].add(edge["from_file"])
        paths = [record["path"] for record in files]
        found = []
        for technology in self.technologies:
            evidence = {path for path in paths if any(pattern.search(path) for pattern in technology.paths)}
            for package, from_files in importers.items():
                if any(fnmatchcase(package, pattern) for pattern in technology.packages):
                    evidence |= from_files
            if evidence:
                found.append({"name": technology.name, "group": technology.group, "files": len(evidence)})
        return found


def _records(directory: Path, name: str) -> list[dict[str, Any]]:
    return loads_jsonl((directory / name).read_text(encoding="utf-8"))


def link_technologies(inventory: dict[str, Any], out_dir: Path, rules: TechRules) -> None:
    """Set `technologies` on every repository that has a code map, and the group order on the
    inventory. A repository without a code map carries no key."""
    inventory["technology_groups"] = list(rules.groups)
    for repo in inventory["repos"]:
        directory = out_dir / "repos" / repo["name"]
        if "languages_code_lines" in repo and (directory / "edges.jsonl").exists():
            repo["technologies"] = rules.used(_records(directory, "files.jsonl"), _records(directory, "edges.jsonl"))
        else:
            repo.pop("technologies", None)


def unnamed_packages(inventory: dict[str, Any], out_dir: Path, rules: TechRules, at_least: int = 2) -> list[tuple[str, int]]:
    """Packages that `at_least` repositories import and no rule names: candidates for tech.yaml."""
    repos: dict[str, set[str]] = defaultdict(set)
    for repo in inventory["repos"]:
        directory = out_dir / "repos" / repo["name"]
        if not (directory / "edges.jsonl").exists():
            continue
        for edge in _records(directory, "edges.jsonl"):
            if edge["type"] == "import" and edge.get("to_package") and not rules.names(edge["to_package"]):
                repos[edge["to_package"]].add(repo["name"])
    return sorted(((package, len(names)) for package, names in repos.items() if len(names) >= at_least), key=lambda item: (-item[1], item[0]))


def _repo_cell(repo: dict[str, Any], files: int) -> str:
    private = ", private" if repo["visibility"] != "public" else ""
    return f"[{repo['name']}](repos/{repo['name']}/) ({files} {'file' if files == 1 else 'files'}{private})"


def render_tech(inventory: dict[str, Any]) -> str:
    repos = [repo for repo in inventory["repos"] if "technologies" in repo]
    users: dict[str, list[tuple[dict[str, Any], int]]] = defaultdict(list)
    group_of: dict[str, str] = {}
    order: list[str] = []
    for repo in repos:
        for technology in repo["technologies"]:
            if technology["name"] not in group_of:
                group_of[technology["name"]] = technology["group"]
                order.append(technology["name"])
            users[technology["name"]].append((repo, technology["files"]))

    org = inventory["organization"]
    out = [
        f"# What {org} builds with",
        "",
        f"Which repositories use which technology, for the {len(repos)} repositories that have a code "
        "map. Generated from `inventory.json` in this directory; do not edit by hand. "
        "[INDEX.md](INDEX.md) lists every repository and what it is.",
        "",
        "A repository uses a technology when one of its files imports the package, or when a file "
        "that only that technology needs is present (a workflow file, a `vercel.json`). The count is "
        "the number of files that show it, so a large count means the technology is central and a "
        "count of one may be a single script. An import is not proof of use: a file can set a "
        "client up and never call it, and the repository's profile says so where it was noticed. "
        "The reverse also holds: a library loaded from a script address, or a service called over plain "
        "HTTP with no package, does not appear here, so for open data and maps also search the "
        "profiles. The names and the packages behind them are set in "
        "`tools/code-map/rules/tech.yaml`. A package that file does not name is not here: search "
        "`edges.jsonl` across `repos/` for its `to_package`.",
        "",
        "To see how a repository uses a technology, open its directory and search `edges.jsonl` for "
        "the package, or read its profile where [INDEX.md](INDEX.md) links one.",
        "",
        "## By technology",
        "",
    ]
    for group in inventory.get("technology_groups", []):
        names = sorted((name for name in order if group_of[name] == group), key=lambda name: (-len(users[name]), name.casefold()))
        if not names:
            continue
        out += [f"### {group}", "", "| Technology | Repositories |", "|---|---|"]
        for name in names:
            cells = [_repo_cell(repo, files) for repo, files in sorted(users[name], key=lambda item: (-item[1], item[0]["name"].casefold()))]
            out.append(f"| {name} | {', '.join(cells)} |")
        out.append("")

    out += ["## By repository", "", "| Repository | Status | Technologies |", "|---|---|---|"]
    for repo in sorted(repos, key=lambda repo: (repo["status"] or "", repo["name"].casefold())):
        names = ", ".join(technology["name"] for technology in repo["technologies"])
        out.append(f"| [{repo['name']}](repos/{repo['name']}/) | {repo['status']} | {names} |")
    return "\n".join(out).rstrip("\n") + "\n"
