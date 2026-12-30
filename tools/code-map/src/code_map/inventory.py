"""Phase 1: one entry per repository, from the GitHub API, repos.yaml and, where a repository
carries one, its manifest. No model.

The result is deterministic: entries sorted by name, no "generated at" time, so building
it twice from the same state of the organization gives the same bytes.
"""

from __future__ import annotations

import json
from typing import Any

from code_map import SCHEMA_VERSION
from code_map import manifest as manifest_file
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


def build(
    source: Source,
    org: str,
    repos_yaml: dict[str, Any],
    rules: SkipRules,
    *,
    carry_over: list[dict[str, Any]] | None = None,
    notes: list[str] | None = None,
    carried: list[str] | None = None,
) -> tuple[dict[str, Any], list[str]]:
    """(inventory, problems). A non-empty problems list means the inventory is not fit to merge.

    `carry_over` is the previous inventory's entries, for a run that cannot see private
    repositories (the weekly Action): a private entry GitHub did not return is kept as it
    was, and its name is added to `carried`. Without it such an entry is a problem.
    `notes` collects what a person should know and does not block a merge.
    """
    problems: list[str] = []
    notes = notes if notes is not None else []
    listed = {repo["name"]: repo for repo in source.list_repos()}

    kept: dict[str, dict[str, Any]] = {}
    for old in carry_over or []:
        if old["name"] not in listed and old.get("visibility") != "public":
            kept[old["name"]] = old
            if carried is not None:
                carried.append(old["name"])
    for old in carry_over or []:
        if old["name"] not in listed and old["name"] not in kept:
            notes.append(f"{old['name']}: was public and GitHub no longer returns it; its entry is removed")

    for name in sorted(set(repos_yaml) - set(listed) - set(kept)):
        problems.append(
            f"{name}: in repos.yaml but not returned by GitHub "
            "(renamed, deleted, or this run cannot see private repositories)"
        )

    entries = list(kept.values())
    for name in sorted(listed, key=str.casefold):
        repo = listed[name]
        entry_yaml = repos_yaml.get(name) or {}
        branch = repo.get("default_branch") or "main"
        commit = source.head(name, branch)

        counts = {"code": 0, "data": 0}
        other: list[str] = []
        truncated = False
        stated: dict[str, Any] = {}
        if commit:
            files, truncated = source.tree(name, commit)
            if any(item["path"] == manifest_file.PATH for item in files):
                text = source.manifest(name, commit)
                stated, ignored = manifest_file.read(text) if text is not None else (None, "could not be read")
                if stated is None:
                    notes.append(f"{name}: {manifest_file.PATH} is ignored: {ignored}")
                    stated = {}
            for item in files:
                label = rules.classify(item["path"], item.get("size"))
                if label in counts:
                    counts[label] += 1
                elif label == "other":
                    other.append(item["path"])
        if truncated:
            problems.append(f"{name}: GitHub cut the file listing short; counts are incomplete")

        has_code = counts["code"] > 0
        # repos.yaml wins key by key, except that its status also decides the kind.
        stack = stated.pop("stack", None)
        if "status" in entry_yaml:
            stated.pop("status", None)
            stated.pop("kind", None)
        elif "status" in stated and not has_code:
            # A new repository from the template: the rule (inactive, no code) stands until it has code.
            notes.append(f"{name}: {manifest_file.PATH} gives a status, but there is no code yet")
            stated.pop("status", None)
            stated.pop("kind", None)
        from_manifest = "status" in stated
        entry_yaml = {**stated, **entry_yaml}
        resolved = resolve(
            name,
            entry_yaml,
            has_commits=commit is not None,
            has_code=has_code,
            readme_only=is_readme_only(other),
            source="manifest" if from_manifest else "repos.yaml",
        )
        problems.extend(resolved.problems)

        pushed_from = entry_yaml.get("pushed_from")
        replaced_by = entry_yaml.get("replaced_by")
        for label, target in (("pushed_from", pushed_from), ("replaced_by", replaced_by)):
            if target and target not in listed and target not in kept:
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
        if stack:
            entries[-1]["stack_stated"] = stack

    entries.sort(key=lambda entry: entry["name"].casefold())
    return {"schema_version": SCHEMA_VERSION, "organization": org, "repos": entries}, problems


# What later steps add to an entry, in the order it is written. Without a fixed order the
# position of a key would depend on which step ran first, and two runs over the same state
# of the organization would differ.
_ADDED_KEYS = ("stack_stated", "languages_code_lines", "work", "profile", "technologies", "maintenance")


def dumps(inventory: dict[str, Any]) -> str:
    def ordered(repo: dict[str, Any]) -> dict[str, Any]:
        first = {key: value for key, value in repo.items() if key not in _ADDED_KEYS}
        return first | {key: repo[key] for key in _ADDED_KEYS if key in repo}

    shaped = {**inventory, "repos": [ordered(repo) for repo in inventory.get("repos", [])]}
    return json.dumps(shaped, indent=2, ensure_ascii=False) + "\n"
