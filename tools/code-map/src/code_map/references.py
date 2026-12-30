"""Outside projects a team could learn from (docs/code-map-design.md, section 9, Phase 5).

`references.yaml` is written by hand and reviewed in a pull request. Nothing here opens,
checks out or indexes an outside repository, and no model reads one in a run. An entry has
to name at least one of our repositories, with a sentence on why, and may only use the
technology names of rules/tech.yaml and the kinds of work of rules/classify.yaml, so the page
can be read beside TECH.md and INDEX.md.

While the file has no entries there is no REFERENCES.md and no link to one.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from code_map.classify import WORK
from code_map.leak import scan_text

REFERENCES_FILE = "REFERENCES.md"
MAX_ENTRIES = 10
_KEYS = {"name", "url", "what", "technologies", "work", "similar_to", "borrow"}
_LINKS = ("similar_to", "borrow")


def _line(value: Any, limit: int) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    return text if text and len(text) <= limit and "\n" not in text and "|" not in text else None


def load(path: Path, repo_names: set[str], technology_names: set[str]) -> tuple[list[dict[str, Any]], list[str]]:
    """The entries in the form the inventory keeps, and what is wrong with the file."""
    text = path.read_text(encoding="utf-8")
    problems = [f"references.yaml: {finding.what}, line {finding.line}" for finding in scan_text(text)]
    raw = (yaml.safe_load(text) or {}).get("references") or []
    if not isinstance(raw, list):
        return [], [*problems, "references.yaml: `references` is not a list"]
    if len(raw) > MAX_ENTRIES:
        problems.append(f"references.yaml: more than {MAX_ENTRIES} entries; a list nobody curates is worse than none")

    entries: list[dict[str, Any]] = []
    for position, item in enumerate(raw, 1):
        if not isinstance(item, dict):
            problems.append(f"references.yaml: entry {position} is not a mapping")
            continue
        label = item.get("name") if isinstance(item.get("name"), str) else f"entry {position}"
        wrong: list[str] = [f"unknown key {key!r}" for key in sorted(set(item) - _KEYS, key=str)]
        name, what = _line(item.get("name"), 60), _line(item.get("what"), 200)
        url = item.get("url")
        if name is None:
            wrong.append("name is not one line of at most 60 characters")
        if what is None:
            wrong.append("what is not one line of at most 200 characters")
        if not isinstance(url, str) or not url.startswith("https://") or any(c.isspace() or c in "()<>" for c in url):
            wrong.append("url is not an https address")
        technologies, work = item.get("technologies") or [], item.get("work") or []
        if not isinstance(technologies, list) or not isinstance(work, list):
            wrong.append("technologies and work are lists")
            technologies, work = [], []
        wrong += [f"technology {t!r} is not a name in rules/tech.yaml" for t in technologies if t not in technology_names]
        wrong += [f"work {w!r} is not one of {', '.join(WORK)}" for w in work if w not in WORK]
        entry: dict[str, Any] = {"name": name, "url": url, "what": what, "technologies": technologies, "work": work}
        for key in _LINKS:
            links = item.get(key) or []
            entry[key] = []
            if not isinstance(links, list):
                wrong.append(f"{key} is not a list")
                continue
            for link in links:
                repo = link.get("repo") if isinstance(link, dict) else None
                why = _line(link.get("why"), 200) if isinstance(link, dict) else None
                if repo not in repo_names:
                    wrong.append(f"{key} names {repo!r}, which is not a repository in the inventory")
                elif why is None:
                    wrong.append(f"{key} for {repo} has no one-line reason of at most 200 characters")
                else:
                    entry[key].append({"repo": repo, "why": why})
        if not wrong and not entry["similar_to"] and not entry["borrow"]:
            wrong.append("names none of our repositories in similar_to or borrow")
        if wrong:
            problems += [f"references.yaml: {label}: {reason}" for reason in wrong]
        else:
            entries.append(entry)

    names = [entry["name"].casefold() for entry in entries]
    if len(names) != len(set(names)):
        problems.append("references.yaml: two entries share a name")
    entries.sort(key=lambda entry: entry["name"].casefold())
    return entries, problems


def link_references(inventory: dict[str, Any], entries: list[dict[str, Any]]) -> None:
    if entries:
        inventory["references"] = entries
    else:
        inventory.pop("references", None)


def render_references(inventory: dict[str, Any]) -> str:
    urls = {repo["name"]: repo["url"] for repo in inventory["repos"]}
    out = [
        "# Outside projects worth reading",
        "",
        "Generated by `tools/code-map` from `tools/code-map/references.yaml`. Do not edit by hand.",
        "",
        "Open-source projects outside the organization that solved a problem one of our "
        "repositories also has. Each entry was written and reviewed by a person. None of these "
        "projects was checked out or indexed, so nothing here is derived from their code; follow "
        "the link and read it. Technology names are those of [TECH.md](TECH.md).",
        "",
    ]
    for entry in inventory.get("references", []):
        out += [f"## [{entry['name']}]({entry['url']})", "", entry["what"], ""]
        if entry["technologies"]:
            out.append(f"- Shares with ours: {', '.join(entry['technologies'])}.")
        if entry["work"]:
            out.append(f"- Kind of work: {', '.join(entry['work'])}.")
        for key, lead in (("similar_to", "Similar to"), ("borrow", "Could be borrowed by")):
            out += [f"- {lead} [{link['repo']}]({urls[link['repo']]}): {link['why']}" for link in entry[key]]
        out.append("")
    return "\n".join(out).rstrip("\n") + "\n"
