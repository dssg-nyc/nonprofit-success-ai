"""Phase 6: the manifest a repository may carry, `.dssg/project.yaml`.

It lets a team say what their repository is, so nobody has to add it to repos.yaml by hand.
The file is text from a repository, so it is data: only the keys below are read, values are
checked against fixed lists or cut to a fixed length, and a manifest that fails any test is
ignored whole. A line in repos.yaml always wins over it.

    schema: 1
    kind: hackathon            # or service | website | learning_material | template
    partner: Example Partner
    event: Example Hackathon, March 2027
    stack: [React, Supabase]   # what the team planned; shown as stated
"""

from __future__ import annotations

from typing import Any

import yaml

from code_map.leak import scan_text
from code_map.status import KINDS

PATH = ".dssg/project.yaml"
SCHEMA = 1
MAX_BYTES = 4096
MAX_TEXT = 80
MAX_STACK = 20
MAX_STACK_ITEM = 40
KEYS = frozenset({"schema", "kind", "partner", "event", "stack"})
MANIFEST_KINDS = ("hackathon", *KINDS)


def _line(value: Any, limit: int) -> str | None:
    """One short line of plain text, or None when the value is not that."""
    if not isinstance(value, str):
        return None
    text = " ".join(value.split())
    if not text or len(text) > limit or any(char in text for char in "`|<>[]"):
        return None
    return text


def read(text: str) -> tuple[dict[str, Any] | None, str | None]:
    """(entry, reason it was ignored). The entry uses repos.yaml's keys, plus `stack`."""
    if len(text.encode("utf-8")) > MAX_BYTES:
        return None, f"larger than {MAX_BYTES} bytes"
    if scan_text(text):
        return None, "carries an email address or a key"
    try:
        data = yaml.safe_load(text)
    except yaml.YAMLError:
        return None, "not valid YAML"
    if not isinstance(data, dict):
        return None, "not a mapping"
    unknown = sorted(str(key) for key in set(data) - KEYS)
    if unknown:
        return None, f"unknown key {unknown[0]!r}"
    if data.get("schema") != SCHEMA:
        return None, f"schema is not {SCHEMA}"
    kind = data.get("kind")
    if kind not in MANIFEST_KINDS:
        return None, f"kind is not one of {', '.join(MANIFEST_KINDS)}"

    entry: dict[str, Any] = {"status": "hackathon"} if kind == "hackathon" else {"status": "active", "kind": kind}
    for key in ("partner", "event"):
        if data.get(key) is not None:
            value = _line(data[key], MAX_TEXT)
            if value is None:
                return None, f"{key} is not one line of at most {MAX_TEXT} characters"
            entry[key] = value
    if data.get("stack") is not None:
        stack = data["stack"]
        if not isinstance(stack, list) or len(stack) > MAX_STACK:
            return None, f"stack is not a list of at most {MAX_STACK} names"
        names = [_line(item, MAX_STACK_ITEM) for item in stack]
        if any(name is None for name in names):
            return None, f"a stack name is not one line of at most {MAX_STACK_ITEM} characters"
        entry["stack"] = names
    return entry, None
