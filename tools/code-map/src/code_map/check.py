"""Offline check of the committed output. This is what CI runs: no token, no network."""

from __future__ import annotations

import json
from pathlib import Path

from typing import Any

from code_map import SCHEMA_VERSION
from code_map.classify import SET_ASIDE, UNCLASSIFIED, UNCLASSIFIED_LIMIT, WORK, work_shares
from code_map.index import FILE_NAMES, code_line_shares, dumps_jsonl, loads_jsonl
from code_map.inventory import dumps
from code_map.leak import scan_dir
from code_map.maintain import MAINTENANCE_FILE, as_of, is_service, proposals, render_maintenance
from code_map.profile import PROFILE, check_profile
from code_map.references import REFERENCES_FILE, load as load_references, render_references
from code_map.render import render
from code_map.status import KINDS, STATUSES
from code_map.tech import TECH_FILE, TechRules, render_tech

REQUIRED = (
    "name", "url", "visibility", "description", "homepage", "default_branch", "indexed_commit",
    "pushed_at", "archived", "is_template", "license", "has_code", "code_files", "data_files",
    "languages_github", "status", "kind", "status_source", "status_confirmed", "pushed_from",
    "inactive_reason", "replaced_by", "partner", "event",
)  # fmt: skip


_RECORD_KEYS = {
    "files.jsonl": ("path", "language", "loc", "role"),
    "symbols.jsonl": ("file", "name", "kind", "exported", "signature", "doc", "start_line", "end_line"),
    "edges.jsonl": ("type", "from_file", "to_file"),
}


def indexed(repo: dict[str, Any]) -> bool:
    """Whether Phase 2 maps this repository's code: active or hackathon, and not a copy of another."""
    return repo.get("status") in ("active", "hackathon") and not repo.get("pushed_from")


def _check_repo(
    repo: dict[str, Any], directory: Path, tech: TechRules | None = None, today: str | None = None, maintenance: bool = False
) -> list[str]:
    name = repo["name"]
    records: dict[str, list[dict[str, Any]]] = {}
    for file_name in FILE_NAMES:
        path = directory / file_name
        if not path.exists():
            return [f"{name}: repos/{name}/{file_name} is missing; run `make code-map`"]
        text = path.read_text(encoding="utf-8")
        records[file_name] = loads_jsonl(text)
        if dumps_jsonl(records[file_name]) != text:
            return [f"{name}: {file_name} is not in the indexer's own formatting"]
        if any(key not in record for record in records[file_name] for key in _RECORD_KEYS[file_name]):
            return [f"{name}: a record in {file_name} lacks a required field"]
    problems = []
    paths = [record["path"] for record in records["files.jsonl"]]
    if paths != sorted(paths):
        problems.append(f"{name}: files.jsonl is not sorted")
    known = set(paths)
    if any(record["file"] not in known for record in records["symbols.jsonl"]):
        problems.append(f"{name}: a symbol names a file that files.jsonl does not list")
    if any(record[key] not in known for record in records["edges.jsonl"] for key in ("from_file", "to_file") if record[key]):
        problems.append(f"{name}: an edge names a file that files.jsonl does not list")
    if repo.get("languages_code_lines") != code_line_shares(records["files.jsonl"]):
        problems.append(f"{name}: languages_code_lines does not match files.jsonl; run `make code-map`")
    files = records["files.jsonl"]
    if any(key not in record for record in files for key in ("work", "rule", "also")):
        problems.append(f"{name}: a record in files.jsonl has no work, rule or also field; run `make code-map`")
    elif any(
        record["work"] not in (None, *WORK, *SET_ASIDE)
        or (record["work"] is None) != (record["rule"] is None)
        or any(label not in WORK or label == record["work"] for label in record["also"])
        or (record["also"] and record["work"] not in WORK)
        for record in files
    ):
        problems.append(f"{name}: files.jsonl has a work label without a rule, or a label that does not exist")
    elif repo.get("work") != work_shares(files):
        problems.append(f"{name}: work shares do not match files.jsonl; run `make code-map`")
    elif repo["work"].get(UNCLASSIFIED, 0) > UNCLASSIFIED_LIMIT:
        problems.append(
            f"{name}: {repo['work'][UNCLASSIFIED]:.0%} of its lines are unclassified (limit "
            f"{UNCLASSIFIED_LIMIT:.0%}); add a rule to tools/code-map/rules/classify.yaml"
        )
    if tech is not None and repo.get("technologies") != tech.used(files, records["edges.jsonl"]):
        problems.append(f"{name}: technologies do not match edges.jsonl and tech.yaml; run `make code-map-tech`")
    if maintenance and repo.get("maintenance") != (proposals(repo, files, today) if is_service(repo) else None):
        problems.append(f"{name}: maintenance proposals do not match the code map; run `make code-map-maintain`")
    profile = directory / PROFILE
    if profile.exists():
        problems.extend(check_profile(repo, profile.read_text(encoding="utf-8"), files))
    if repo.get("profile") != (f"repos/{name}/{PROFILE}" if profile.exists() else None):
        problems.append(f"{name}: inventory.json and {PROFILE} disagree on whether there is a profile; run `make code-map-profiles`")
    return problems


def _check_golden(out_dir: Path, golden_dir: Path) -> list[str]:
    """Hand-made answers for one real file per language, compared with the published output."""
    problems = []
    for path in sorted(golden_dir.glob("*.json")) if golden_dir.exists() else []:
        golden = json.loads(path.read_text(encoding="utf-8"))
        directory = out_dir / "repos" / golden["repo"]
        if not (directory / "symbols.jsonl").exists():
            problems.append(f"golden {path.name}: {golden['repo']} has no code map")
            continue
        symbols = loads_jsonl((directory / "symbols.jsonl").read_text(encoding="utf-8"))
        edges = loads_jsonl((directory / "edges.jsonl").read_text(encoding="utf-8"))
        got = {
            "symbols": [[s["name"], s["kind"], s["exported"], s["signature"]] for s in symbols if s["file"] == golden["file"]],
            "imports": [
                e["to_file"] or e["to_package"]
                for e in edges
                if e["type"] == "import" and e["from_file"] == golden["file"]
            ],
            "calls": [
                [e["from_symbol"], e["to_file"], e["to_symbol"]]
                for e in edges
                if e["type"] == "call" and e["from_file"] == golden["file"]
            ],
        }
        for label, found in got.items():
            if sorted(map(json.dumps, found)) != sorted(map(json.dumps, golden[label])):
                problems.append(
                    f"golden {path.name}: {label} of {golden['repo']}/{golden['file']} differ from the hand-made "
                    "answer (if that file changed upstream, read it again and update the answer)"
                )
    return problems


def check(
    out_dir: Path,
    golden_dir: Path | None = None,
    tech_rules: Path | None = None,
    maintenance: bool = False,
    references: Path | None = None,
) -> list[str]:
    """`tech_rules` is rules/tech.yaml; without it the technologies and TECH.md are not checked.
    `maintenance` also checks each entry's proposals and MAINTENANCE.md. `references` is
    references.yaml; it needs `tech_rules`, whose names an entry may use."""
    tech = TechRules.load(tech_rules) if tech_rules is not None else None
    problems: list[str] = []
    inventory_path = out_dir / "inventory.json"
    if not inventory_path.exists():
        return [f"{inventory_path} does not exist; run `make code-map`"]

    text = inventory_path.read_text(encoding="utf-8")
    inventory = json.loads(text)
    if inventory.get("schema_version") != SCHEMA_VERSION:
        problems.append(f"inventory.json: schema_version is not {SCHEMA_VERSION}")
    if dumps(inventory) != text:
        problems.append("inventory.json: not in the indexer's own formatting (edited by hand?)")

    names = [repo.get("name", "") for repo in inventory.get("repos", [])]
    if names != sorted(names, key=str.casefold):
        problems.append("inventory.json: repositories are not sorted by name")
    if len(set(names)) != len(names):
        problems.append("inventory.json: a repository appears twice")

    for repo in inventory.get("repos", []):
        name = repo.get("name", "?")
        missing = [key for key in REQUIRED if key not in repo]
        if missing:
            problems.append(f"{name}: missing {', '.join(missing)}")
            continue
        if repo["status"] not in STATUSES:
            problems.append(f"{name}: status is {repo['status']!r}; set it in tools/code-map/repos.yaml")
        if repo["status"] == "active" and repo["kind"] not in KINDS:
            problems.append(f"{name}: an active repository needs a kind")
        if repo["status"] != "active" and repo["kind"] is not None:
            problems.append(f"{name}: kind is only for active repositories")
        if repo["status"] in ("active", "hackathon") and not repo["has_code"]:
            problems.append(f"{name}: {repo['status']} but has no code")
        if repo["status"] == "inactive" and not (repo["inactive_reason"] or repo["replaced_by"]):
            problems.append(f"{name}: inactive with no reason")

    repos_dir = out_dir / "repos"
    wanted = {repo["name"]: repo for repo in inventory.get("repos", []) if indexed(repo)}
    for name, repo in wanted.items():
        problems.extend(_check_repo(repo, repos_dir / name, tech, as_of(inventory), maintenance))
    for extra in sorted(p.name for p in repos_dir.iterdir() if p.is_dir()) if repos_dir.exists() else []:
        if extra not in wanted:
            problems.append(f"{extra}: has a directory under repos/ but is not an active or hackathon repository")
    for repo in inventory.get("repos", []):
        if repo.get("name") not in wanted and "languages_code_lines" in repo:
            problems.append(f"{repo['name']}: carries code-line shares but has no code map")
        if repo.get("name") not in wanted and "technologies" in repo:
            problems.append(f"{repo['name']}: carries technologies but has no code map")
        if "maintenance" in repo and (repo.get("name") not in wanted or not is_service(repo)):
            problems.append(f"{repo['name']}: carries maintenance proposals but is not a mapped service")
        if repo.get("name") not in wanted and "profile" in repo:
            problems.append(f"{repo['name']}: carries a profile but has no code map")
    if golden_dir is not None:
        problems.extend(_check_golden(out_dir, golden_dir))

    index_path = out_dir / "INDEX.md"
    if not index_path.exists():
        problems.append("INDEX.md does not exist")
    elif index_path.read_text(encoding="utf-8") != render(inventory):
        problems.append("INDEX.md does not match inventory.json; run `make code-map`")

    if tech is not None:
        if inventory.get("technology_groups") != list(tech.groups):
            problems.append("inventory.json: technology_groups does not match tech.yaml; run `make code-map-tech`")
        tech_path = out_dir / TECH_FILE
        if not tech_path.exists():
            problems.append(f"{TECH_FILE} does not exist; run `make code-map-tech`")
        elif tech_path.read_text(encoding="utf-8") != render_tech(inventory):
            problems.append(f"{TECH_FILE} does not match inventory.json; run `make code-map-tech`")

    if maintenance:
        page = out_dir / MAINTENANCE_FILE
        if not page.exists():
            problems.append(f"{MAINTENANCE_FILE} does not exist; run `make code-map-maintain`")
        elif page.read_text(encoding="utf-8") != render_maintenance(inventory, out_dir):
            problems.append(f"{MAINTENANCE_FILE} does not match inventory.json; run `make code-map-maintain`")

    if references is not None and tech is not None:
        entries, wrong = load_references(
            references, {repo.get("name", "") for repo in inventory.get("repos", [])}, {t.name for t in tech.technologies}
        )
        problems.extend(wrong)
        page = out_dir / REFERENCES_FILE
        if inventory.get("references", []) != entries or ("references" in inventory and not entries):
            problems.append("inventory.json: references do not match references.yaml; run `make code-map-references`")
        elif not entries and page.exists():
            problems.append(f"{REFERENCES_FILE} exists but references.yaml has no entries; run `make code-map-references`")
        elif entries and (not page.exists() or page.read_text(encoding="utf-8") != render_references(inventory)):
            problems.append(f"{REFERENCES_FILE} does not match inventory.json; run `make code-map-references`")

    for finding in scan_dir(out_dir):
        problems.append(f"leak test: {finding.what} in {finding.file}, line {finding.line}")
    return problems
