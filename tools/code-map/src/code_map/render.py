"""INDEX.md: the one page a person, or a volunteer's coding assistant, reads first.

Rendered from inventory.json alone, so `code-map check` can prove the two agree.
"""

from __future__ import annotations

from typing import Any

_KIND_LABEL = {
    "service": "service",
    "website": "website",
    "learning_material": "learning material",
    "template": "template",
}


def _cell(text: str | None) -> str:
    return (text or "").replace("|", "\\|").replace("\n", " ").strip()


def _languages(repo: dict[str, Any]) -> str:
    """By lines of code once the repository is mapped; GitHub's byte shares until then."""
    shares = repo.get("languages_code_lines") or repo["languages_github"]
    top = [(language, share) for language, share in shares.items() if round(share * 100) >= 1][:3]
    return ", ".join(f"{language} {share:.0%}" for language, share in top)


def _name(repo: dict[str, Any]) -> str:
    lock = " (private)" if repo["visibility"] != "public" else ""
    return f"[{repo['name']}]({repo['url']}){lock}"


def _work(repo: dict[str, Any]) -> str:
    """The three largest kinds of work by lines, and the unclassified share when it is worth seeing."""
    shares = repo.get("work") or {}
    top = [(work, share) for work, share in shares.items() if work != "unclassified" and round(share * 100) >= 1][:3]
    text = ", ".join(f"{work.replace('_', ' ')} {share:.0%}" for work, share in top)
    if shares.get("unclassified", 0) >= 0.05:
        text += f" (unclassified {shares['unclassified']:.0%})"
    return text


def _what(repo: dict[str, Any]) -> str:
    parts = [_cell(repo["description"])]
    if repo.get("partner"):
        parts.append(f"Built for {_cell(repo['partner'])}.")
    if repo.get("event"):
        parts.append(f"Event: {_cell(repo['event'])}.")
    if repo.get("stack_stated"):
        parts.append(f"Stack as the team stated it: {_cell(', '.join(repo['stack_stated']))}.")
    if repo.get("pushed_from"):
        parts.append(f"Receives its code from `{repo['pushed_from']}`; see that entry.")
    if "languages_code_lines" in repo:
        parts.append(f"[Code map](repos/{repo['name']}/)")
    if repo.get("profile"):
        parts.append(f"[Profile]({repo['profile']})")
    if repo.get("homepage"):
        parts.append(f"[Live]({repo['homepage']})")
    if not repo.get("status_confirmed", True):
        parts.append("Status proposed, not yet confirmed.")
    return " ".join(part for part in parts if part)


def _indexed_table(repos: list[dict[str, Any]], with_kind: bool) -> list[str]:
    head = "| Repository | Kind | Last push | Languages | Work | What |" if with_kind else (
        "| Repository | Last push | Languages | Work | What |"
    )
    lines = [head, "|---|---|---|---|---|---|" if with_kind else "|---|---|---|---|---|"]
    for repo in repos:
        cells = [_name(repo)]
        if with_kind:
            cells.append(_KIND_LABEL.get(repo["kind"] or "", ""))
        cells += [repo["pushed_at"] or "", _languages(repo), _work(repo), _what(repo)]
        lines.append("| " + " | ".join(cells) + " |")
    return lines


def render(inventory: dict[str, Any]) -> str:
    repos = inventory["repos"]
    by_status: dict[str | None, list[dict[str, Any]]] = {}
    for repo in repos:
        by_status.setdefault(repo["status"], []).append(repo)
    for group in by_status.values():
        group.sort(key=lambda repo: (repo["pushed_at"] or "", repo["name"]), reverse=True)

    org = inventory["organization"]
    private = sum(1 for repo in repos if repo["visibility"] != "public")
    out = [
        f"# What {org} has built",
        "",
        f"Every repository in the [{org}](https://github.com/{org}) organization: "
        f"{len(repos)} in all, {private} of them private. Generated from `inventory.json` in this "
        "directory; do not edit by hand.",
        "",
        "- **Active**: someone runs it or is still building it.",
        "- **Hackathon**: built in one event and frozen. Read it for how the problem was solved.",
        "- **Inactive**: no code, only a README, or replaced. Listed so nobody goes looking twice.",
        "",
        "Language shares count lines of code, with notebook outputs left out. A repository with "
        "no code map yet shows GitHub's shares, which count bytes.",
        "Work shares count the same lines, with tests and documentation left out: `ai`, "
        "`data prep`, `backend`, `frontend` and `infra`, set by the rules in "
        "`tools/code-map/rules/classify.yaml`. A file whose imports make it two kinds at once, such "
        "as a dashboard that prepares its own data, has its lines split evenly between them. Each "
        "file's labels and the rule that set them are in `files.jsonl` (`work`, `also`, `rule`).",
        "A private repository's link opens only for organization members.",
        "",
        "## How to read the code map",
        "",
        "Each active and hackathon repository has a directory under `repos/` with three files, "
        "one JSON record per line. A repository that only receives another's code has none.",
        "",
        "- `files.jsonl`: every file, with its language and lines of code. Data files are listed "
        "by path and format and were never opened. Secret files and generated code are not listed.",
        "- `symbols.jsonl`: functions, classes, methods, types, exported constants, notebook "
        "headings (`section`), routes (`route`) and database tables (`table`), each with its file "
        "and lines. Signatures carry no default values.",
        "- `edges.jsonl`: `import` edges to a file in the repository (`to_file`) or an outside "
        "package (`to_package`), and `call` edges from one symbol to another.",
        "",
        "A repository with a `Profile` link also has `profile.md`: what it does, its stack and what "
        "can be borrowed from it, each claim with the file that shows it. A profile is drafted by a "
        "model from the code and approved by a person before it is linked here.",
        "",
        "Which repositories use Supabase, Streamlit, a map library or a model SDK is in "
        "[TECH.md](TECH.md), one row per technology. For a package it does not name, search "
        "`edges.jsonl` across `repos/` for its `to_package`. To see how a route or function is "
        "built, find it in `symbols.jsonl` and follow its `call` edges. What each repository "
        "lacks (a README, a license, a CI check, a test) is in [MAINTENANCE.md](MAINTENANCE.md)."
        + (
            " Projects outside the organization that are worth reading are in [REFERENCES.md](REFERENCES.md)."
            if inventory.get("references")
            else ""
        ),
        "",
    ]

    if by_status.get("active"):
        out += ["## Active", "", *_indexed_table(by_status["active"], with_kind=True), ""]
    if by_status.get("hackathon"):
        out += ["## Hackathon", "", *_indexed_table(by_status["hackathon"], with_kind=False), ""]
    if by_status.get("inactive"):
        out += ["## Inactive", "", "| Repository | Last push | Why | What |", "|---|---|---|---|"]
        for repo in by_status["inactive"]:
            why = _cell(repo["inactive_reason"])
            if repo.get("replaced_by"):
                moved = f"work moved to `{repo['replaced_by']}`"
                why = f"{why}; {moved}" if why else moved
            out.append(f"| {_name(repo)} | {repo['pushed_at'] or ''} | {why} | {_cell(repo['description'])} |")
        out.append("")
    if by_status.get(None):
        out += ["## Not yet labelled", ""]
        out += [f"- {_name(repo)}: has code and needs a status in `tools/code-map/repos.yaml`." for repo in by_status[None]]
        out.append("")

    return "\n".join(out).rstrip("\n") + "\n"
