"""Phase 3: what kind of work a file is, decided by the rules in `rules/classify.yaml`."""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from fnmatch import fnmatchcase
from pathlib import Path
from typing import Any

import yaml

from code_map.skip import CODE_EXTENSIONS

WORK = ("ai", "data_prep", "backend", "frontend", "infra")
SET_ASIDE = ("tests", "docs")  # labelled, and left out of the shares
USED_BY = "used-by:"
UNCLASSIFIED = "unclassified"
UNCLASSIFIED_LIMIT = 0.15
_CODE = frozenset(CODE_EXTENSIONS.values())


@dataclass(frozen=True)
class _Rule:
    id: str
    label: str
    packages: tuple[str, ...] = ()
    match: tuple[re.Pattern[str], ...] = ()
    languages: frozenset[str] = frozenset()


def _rules(entries: list[dict[str, Any]], allowed: tuple[str, ...]) -> list[_Rule]:
    rules = []
    for entry in entries:
        if entry["label"] not in allowed:
            raise ValueError(f"classify.yaml: rule {entry['id']} has label {entry['label']!r}, not one of {allowed}")
        rules.append(
            _Rule(
                entry["id"],
                entry["label"],
                tuple(entry.get("packages", ())),
                tuple(re.compile(pattern) for pattern in entry.get("match", ())),
                frozenset(entry.get("languages", ())),
            )
        )
    return rules


@dataclass
class Classifier:
    order: tuple[str, ...]
    first: list[_Rule]
    imports: dict[str, tuple[str, ...]]
    paths: list[_Rule]
    types: list[_Rule]

    @classmethod
    def load(cls, path: Path) -> Classifier:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
        order = tuple(raw["order"])
        if sorted(order) != sorted(WORK):
            raise ValueError(f"classify.yaml: order must list exactly {WORK}")
        unknown = set(raw.get("imports", {})) - set(WORK)
        if unknown:
            raise ValueError(f"classify.yaml: imports has unknown labels {sorted(unknown)}")
        classifier = cls(
            order,
            _rules(raw.get("first", []), (*WORK, *SET_ASIDE)),
            {label: tuple(patterns) for label, patterns in raw.get("imports", {}).items()},
            _rules(raw.get("paths", []), WORK),
            _rules(raw.get("types", []), WORK),
        )
        ids = [rule.id for rule in (*classifier.first, *classifier.paths, *classifier.types)]
        if len(ids) != len(set(ids)):
            raise ValueError("classify.yaml: two rules share an id")
        return classifier

    def label(self, path: str, language: str | None, packages: list[str]) -> tuple[str | None, str | None, list[str]]:
        """(work, rule id, also) for one file; (None, None, []) when no rule matches.

        `also` is every other label the file's imports matched, in `order`, without `infra`:
        a server that imports its build tool is not infrastructure. Path and file type
        say less than an import does, so there the first label in `order` stands alone.
        """
        packages = sorted(packages)
        for rule in self.first:
            if any(fnmatchcase(package, pattern) for package in packages for pattern in rule.packages):
                return rule.label, rule.id, []
            if any(pattern.search(path) for pattern in rule.match):
                return rule.label, rule.id, []

        found: dict[str, str] = {}
        for label, patterns in self.imports.items():
            for package in packages:
                if any(fnmatchcase(package, pattern) for pattern in patterns):
                    found.setdefault(label, f"import:{package}")
        for stage in (None, self.paths, self.types):
            for rule in stage or []:
                if any(pattern.search(path) for pattern in rule.match) or (language and language in rule.languages):
                    found.setdefault(rule.label, rule.id)
            labels = [label for label in self.order if label in found]
            if labels:
                also = [label for label in labels[1:] if label != "infra"] if stage is None else []
                return labels[0], found[labels[0]], also
        return None, None, []


def classify(files: list[dict[str, Any]], edges: list[dict[str, Any]], classifier: Classifier) -> None:
    """Set `work`, `rule` and `also` on every file record. A file that was not read (data) gets none."""
    packages: dict[str, set[str]] = defaultdict(set)
    importers: dict[str, set[str]] = defaultdict(set)
    for edge in edges:
        if edge["type"] != "import":
            continue
        if edge.get("to_package"):
            packages[edge["from_file"]].add(edge["to_package"])
        elif edge.get("to_file") and edge["to_file"] != edge["from_file"]:
            importers[edge["to_file"]].add(edge["from_file"])
    for record in files:
        work, rule, also = None, None, []
        if record.get("loc") is not None:
            work, rule, also = classifier.label(record["path"], record.get("language"), list(packages[record["path"]]))
        record["work"], record["rule"], record["also"] = work, rule, also
    _used_by(files, importers, classifier.order)


def _used_by(files: list[dict[str, Any]], importers: dict[str, set[str]], order: tuple[str, ...]) -> None:
    """Label code no rule matched with the kind of work most of its importers are.

    Repeats, so a helper used only by other helpers is reached once they have a label. Each
    round reads the labels of the round before, so the result does not depend on file order.
    """
    by_path = {record["path"]: record for record in files}
    for _ in range(len(files)):
        decided: dict[str, str] = {}
        for record in files:
            if record["work"] is not None or record.get("language") not in _CODE or not record.get("loc"):
                continue
            votes: dict[str, int] = defaultdict(int)
            for path in importers[record["path"]]:
                if by_path[path]["work"] in WORK:
                    votes[by_path[path]["work"]] += 1
            if votes:
                decided[record["path"]] = min(votes, key=lambda label: (-votes[label], order.index(label)))
        if not decided:
            return
        for path, label in decided.items():
            by_path[path]["work"], by_path[path]["rule"] = label, f"{USED_BY}{label}"


def work_shares(files: list[dict[str, Any]]) -> dict[str, float]:
    """Share of lines per kind of work, largest first, tests and docs left out.

    Counted: every code file, and any other text file a rule labelled. A code file with no
    label counts as `unclassified`; an unlabelled JSON or text file is not counted at all.
    A file with labels in `also` has its lines split evenly between all of its labels.
    """
    lines: dict[str, float] = defaultdict(float)
    for record in files:
        work = record.get("work")
        if not record.get("loc") or work in SET_ASIDE:
            continue
        if work is None and record.get("language") not in _CODE:
            continue
        labels = [work or UNCLASSIFIED, *(record.get("also") or [])]
        for label in labels:
            lines[label] += record["loc"] / len(labels)
    total = sum(lines.values())
    shares = {work: round(count / total, 3) for work, count in lines.items()} if total else {}
    return dict(sorted(((k, v) for k, v in shares.items() if v > 0), key=lambda item: (-item[1], item[0])))
