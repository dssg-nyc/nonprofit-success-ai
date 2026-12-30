"""Phase 1: one entry per repository, from the GitHub API and repos.yaml. No model.

The result is deterministic: entries sorted by name, no "generated at" time, so building
it twice from the same state of the organization gives the same bytes.
"""

from __future__ import annotations

import json
from typing import Any

from code_map import SCHEMA_VERSION
from code_map.github import Source
from code_map.skip import SkipRules, is_readme_only
from code_map.status import resolve


def _shares(byte_counts: dict[str, int]) -> dict[str, float]:
    """GitHub's byte counts as shares, largest first. Shares under 0.1% are dropped."""
    total = sum(byte_counts.values())
    if not total:
        return {}
    shares = {language: round(count / total, 3) for language, count in byte_counts.items()}
    ordered = sorted(shares.items(), key=lambda item: (-item[1], item[0]))
    return {language: share for language, share in ordered if share > 0}


def build(source: Source, org: str, repos_yaml: dict[str, Any], rules: SkipRules) -> tuple[dict[str, Any], list[str]]:
    """(inventory, problems). A non-empty problems list means the inventory is not fit to merge."""
    problems: list[str] = []
    listed = {repo["name"]: repo for repo in source.list_repos()}

    for name in sorted(set(repos_yaml) - set(listed)):
        problems.append(
            f"{name}: in repos.yaml but not returned by GitHub "
            "(renamed, deleted, or this run cannot see private repositories)"
        )

    entries = []
    for name in sorted(listed, key=str.casefold):
        repo = listed[name]
        entry_yaml = repos_yaml.get(name) or {}
        branch = repo.get("default_branch") or "main"
        commit = source.head(name, branch)

        counts = {"code": 0, "data": 0}
        other: list[str] = []
        truncated = False
        if commit:
            files, truncated = source.tree(name, commit)
            for item in files:
                label = rules.classify(item["path"], item.get("size"))
                if label in counts:
                    counts[label] += 1
                elif label == "other":
                    other.append(item["path"])
        if truncated:
            problems.append(f"{name}: GitHub cut the file listing short; counts are incomplete")

        has_code = counts["code"] > 0
        resolved = resolve(
            name,
            entry_yaml,
            has_commits=commit is not None,
            has_code=has_code,
            readme_only=is_readme_only(other),
        )
        problems.extend(resolved.problems)

        pushed_from = entry_yaml.get("pushed_from")
        replaced_by = entry_yaml.get("replaced_by")
        for label, target in (("pushed_from", pushed_from), ("replaced_by", replaced_by)):
            if target and target not in listed:
                problems.append(f"{name}: {label} names '{target}', which is not in the organization")

        license_info = repo.get("license") or {}
        entries.append(
            {
                "name": name,
                "url": repo["html_url"],
                "visibility": repo["visibility"],
                "description": (repo.get("description") or "").strip(),
                "homepage": (repo.get("homepage") or "").strip() or None,
                "default_branch": branch,
                "indexed_commit": commit,
                "pushed_at": (repo.get("pushed_at") or "")[:10] or None,
                "archived": bool(repo.get("archived")),
                "is_template": bool(repo.get("is_template")),
                "license": license_info.get("spdx_id"),
                "has_code": has_code,
                "code_files": counts["code"],
                "data_files": counts["data"],
                "languages_github": _shares(source.languages(name)) if commit else {},
                "status": resolved.status,
                "kind": resolved.kind,
                "status_source": resolved.status_source,
                "status_confirmed": entry_yaml.get("confirmed", True) is not False,
                "pushed_from": pushed_from,
                "inactive_reason": resolved.inactive_reason,
                "replaced_by": replaced_by,
                "partner": entry_yaml.get("partner"),
                "event": entry_yaml.get("event"),
            }
        )

    return {"schema_version": SCHEMA_VERSION, "organization": org, "repos": entries}, problems


def dumps(inventory: dict[str, Any]) -> str:
    return json.dumps(inventory, indent=2, ensure_ascii=False) + "\n"
