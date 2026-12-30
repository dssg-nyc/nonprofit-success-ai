"""Status and kind of a repository: repos.yaml first, then the no-code rule.

Status decides what the indexer does with a repository (design doc, section 4):
active and hackathon are indexed, inactive is listed with its reason and nothing more.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

STATUSES = ("active", "hackathon", "inactive")
KINDS = ("service", "website", "learning_material", "template")
YAML_KEYS = frozenset(
    {"status", "kind", "partner", "event", "pushed_from", "replaced_by", "inactive_reason", "confirmed"}
)


@dataclass
class Resolved:
    status: str | None
    kind: str | None
    status_source: str | None
    inactive_reason: str | None
    problems: list[str] = field(default_factory=list)


def rule_reason(*, has_commits: bool, readme_only: bool) -> str:
    if not has_commits:
        return "no commits"
    return "README only" if readme_only else "no code"


def resolve(
    name: str,
    entry: dict[str, Any] | None,
    *,
    has_commits: bool,
    has_code: bool,
    readme_only: bool,
    source: str = "repos.yaml",
) -> Resolved:
    """Work out one repository's status. Never guesses: a gap is reported as a problem.

    `source` is what set the status in `entry`: repos.yaml, or the repository's manifest."""
    entry = entry or {}
    problems = [f"{name}: unknown key '{key}' in repos.yaml" for key in sorted(set(entry) - YAML_KEYS)]
    status = entry.get("status")
    kind = entry.get("kind")

    if status is None:
        if has_code:
            problems.append(f"{name}: has code but no status in repos.yaml")
            return Resolved(None, None, None, None, problems)
        if kind is not None:
            problems.append(f"{name}: kind is set, but a repository with no code is inactive")
        reason = entry.get("inactive_reason") or rule_reason(has_commits=has_commits, readme_only=readme_only)
        return Resolved("inactive", None, "rule", reason, problems)

    if status not in STATUSES:
        problems.append(f"{name}: status '{status}' is not one of {', '.join(STATUSES)}")
        return Resolved(None, None, source, None, problems)

    reason = None
    if status == "inactive":
        reason = entry.get("inactive_reason")
        if not reason and not entry.get("replaced_by"):
            problems.append(f"{name}: inactive in repos.yaml needs inactive_reason or replaced_by")
    elif not has_code:
        problems.append(f"{name}: status '{status}' but the repository has no code")

    if status == "active":
        if kind not in KINDS:
            problems.append(f"{name}: an active repository needs a kind, one of {', '.join(KINDS)}")
            kind = None
    elif kind is not None:
        problems.append(f"{name}: kind is only for active repositories")
        kind = None

    return Resolved(status, kind, source, reason, problems)
