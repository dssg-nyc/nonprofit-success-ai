"""`code-map inventory` lists the repositories, `code-map index` maps the code of each active
and hackathon one (both need GitHub access), and `code-map check` verifies the result offline.
`code-map show` prints one mapped file for the profile skill; `code-map profiles` and
`code-map tech`, `code-map maintain` and `code-map references` rewrite what is derived from the
committed files (profile links, technologies, maintenance proposals, outside references, and
the pages INDEX.md, TECH.md, MAINTENANCE.md, REFERENCES.md). `code-map report` prints the weekly
pull request's text. All of these are offline."""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

import json
import shutil

import yaml

from code_map.check import check, indexed
from code_map.classify import UNCLASSIFIED, UNCLASSIFIED_LIMIT, Classifier
from code_map.checkout import CheckoutError, checkout
from code_map.github import GitHub, GitHubError
from code_map.index import index_repo, write
from code_map.inventory import build, dumps
from code_map.maintain import MAINTENANCE_FILE, link_maintenance, render_maintenance
from code_map.profile import ShowError, link_profiles, show
from code_map.references import REFERENCES_FILE, link_references, load as load_references, render_references
from code_map.render import render
from code_map.report import weekly
from code_map.skip import SkipRules
from code_map.tech import TECH_FILE, TechRules, link_technologies, render_tech, unnamed_packages

TOOL_DIR = Path(__file__).resolve().parents[2]
DEFAULT_OUT = TOOL_DIR.parents[1] / "code-map"


def _token() -> str | None:
    """GITHUB_TOKEN or GH_TOKEN, else the signed-in gh CLI's token. Never printed."""
    for name in ("GITHUB_TOKEN", "GH_TOKEN"):
        if os.environ.get(name):
            return os.environ[name]
    try:
        proc = subprocess.run(["gh", "auth", "token"], capture_output=True, text=True, timeout=10, check=False)  # noqa: S603, S607
    except (OSError, subprocess.SubprocessError):
        return None
    return proc.stdout.strip() or None if proc.returncode == 0 else None


def _problems(problems: list[str]) -> int:
    for problem in problems:
        print(f"  - {problem}", file=sys.stderr)
    return 1 if problems else 0


def _tech_rules() -> TechRules:
    return TechRules.load(TOOL_DIR / "rules" / "tech.yaml")


def _write_derived(inventory: dict, out: Path) -> None:
    """Everything that is read back from the committed files, then the three pages' sources."""
    link_profiles(inventory, out)
    link_technologies(inventory, out, _tech_rules())
    link_maintenance(inventory, out)
    # A bad entry in references.yaml is left out here and reported by `code-map references` and `check`.
    entries, _ = load_references(
        TOOL_DIR / "references.yaml",
        {repo["name"] for repo in inventory["repos"]},
        {technology.name for technology in _tech_rules().technologies},
    )
    link_references(inventory, entries)
    if entries:
        (out / REFERENCES_FILE).write_text(render_references(inventory), encoding="utf-8")
    else:
        (out / REFERENCES_FILE).unlink(missing_ok=True)
    (out / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    (out / "INDEX.md").write_text(render(inventory), encoding="utf-8")
    (out / TECH_FILE).write_text(render_tech(inventory), encoding="utf-8")
    (out / MAINTENANCE_FILE).write_text(render_maintenance(inventory, out), encoding="utf-8")


def _carried(path: Path | None) -> set[str]:
    """Names the inventory step carried over because this run could not see them."""
    if path is None or not path.exists():
        return set()
    return {line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()}


def _inventory(args: argparse.Namespace) -> int:
    token = None if args.public_only else _token()
    if token is None:
        print("no GitHub token: only public repositories are visible to this run", file=sys.stderr)
    repos_yaml = yaml.safe_load((TOOL_DIR / "repos.yaml").read_text(encoding="utf-8")) or {}
    rules = SkipRules.load(TOOL_DIR / "rules" / "skip.yaml")
    previous_path = args.out / "inventory.json"
    previous = json.loads(previous_path.read_text(encoding="utf-8"))["repos"] if previous_path.exists() else []
    notes: list[str] = []
    carried: list[str] = []
    try:
        inventory, problems = build(
            GitHub(args.org, token), args.org, repos_yaml, rules,
            carry_over=previous if args.carry_over else None, notes=notes, carried=carried,
        )  # fmt: skip
    except GitHubError as err:
        print(f"GitHub: {err}", file=sys.stderr)
        return 2
    for note in notes:
        print(f"  note: {note}")
    if carried:
        print(f"carried over, not refreshed (this run cannot see them): {', '.join(sorted(carried, key=str.casefold))}")
    if args.carried_out:
        args.carried_out.write_text("".join(f"{name}\n" for name in sorted(carried, key=str.casefold)), encoding="utf-8")

    # A run that cannot see a repository named in repos.yaml would silently delete its
    # entry. Write nothing in that case.
    if any("not returned by GitHub" in problem for problem in problems):
        print("nothing written:", file=sys.stderr)
        return _problems(problems)

    args.out.mkdir(parents=True, exist_ok=True)
    # Phase 2's line shares stay with an entry only while its commit is the one that was indexed.
    kept = {r["name"]: r for r in previous if "languages_code_lines" in r}
    for repo in inventory["repos"]:
        old = kept.get(repo["name"])
        if old and old["indexed_commit"] == repo["indexed_commit"] and indexed(repo):
            repo["languages_code_lines"] = old["languages_code_lines"]
            if "work" in old:
                repo["work"] = old["work"]
    _write_derived(inventory, args.out)
    print(f"wrote {len(inventory['repos'])} repositories to {args.out}")
    if problems:
        print("written, with problems to fix before merging:", file=sys.stderr)
    return _problems(problems)


def _index(args: argparse.Namespace) -> int:
    inventory_path = args.out / "inventory.json"
    if not inventory_path.exists():
        print("no inventory.json: run `code-map inventory` first", file=sys.stderr)
        return 2
    inventory = json.loads(inventory_path.read_text(encoding="utf-8"))
    rules = SkipRules.load(TOOL_DIR / "rules" / "skip.yaml")
    token = _token()
    repos_dir = args.out / "repos"
    wanted = {repo["name"] for repo in inventory["repos"] if indexed(repo)}
    carried = _carried(args.carried)

    # An inactive repository, or one that left the organization, keeps no directory.
    for stale in sorted(p for p in repos_dir.iterdir() if p.is_dir() and p.name not in wanted) if repos_dir.exists() else []:
        shutil.rmtree(stale)

    failed, flagged = [], []
    classifier = Classifier.load(TOOL_DIR / "rules" / "classify.yaml")
    for repo in inventory["repos"]:
        if repo["name"] not in wanted:
            repo.pop("languages_code_lines", None)
            repo.pop("work", None)
            continue
        if args.only and repo["name"] not in args.only:
            continue
        if repo["name"] in carried:
            print(f"{repo['name']}: carried over, not checked out")
            continue
        try:
            root = checkout(inventory["organization"], repo["name"], repo["indexed_commit"], args.cache, token)
        except CheckoutError as err:
            failed.append(f"{repo['name']}: {err}")
            continue
        result = index_repo(root, rules, classifier)
        write(result, repos_dir / repo["name"])
        repo["languages_code_lines"] = result.languages_code_lines
        repo["work"] = result.work
        if result.work.get(UNCLASSIFIED, 0) > UNCLASSIFIED_LIMIT:
            flagged.append(f"{repo['name']}: {result.work[UNCLASSIFIED]:.0%} of its lines match no rule in classify.yaml")
        print(f"{repo['name']}: {len(result.files)} files, {len(result.symbols)} symbols, {len(result.edges)} edges")
        for note in result.notes:
            print(f"  note: {note}")

    _write_derived(inventory, args.out)
    for line in flagged:
        print(f"  flag: {line}")
    return _problems(failed)


def _check(args: argparse.Namespace) -> int:
    problems = check(args.out, TOOL_DIR / "golden", TOOL_DIR / "rules" / "tech.yaml", maintenance=True, references=TOOL_DIR / "references.yaml")
    if not problems:
        print(f"{args.out}: ok")
    return _problems(problems)


def _profiles(args: argparse.Namespace) -> int:
    """Offline: record which repositories have a profile.md, and link them from INDEX.md."""
    inventory_path = args.out / "inventory.json"
    inventory = json.loads(inventory_path.read_text(encoding="utf-8"))
    _write_derived(inventory, args.out)
    print(f"{sum(1 for repo in inventory['repos'] if 'profile' in repo)} profiles linked")
    return 0


def _tech(args: argparse.Namespace) -> int:
    """Offline: record which technologies each mapped repository uses, and write TECH.md."""
    inventory = json.loads((args.out / "inventory.json").read_text(encoding="utf-8"))
    _write_derived(inventory, args.out)
    named = {technology["name"] for repo in inventory["repos"] for technology in repo.get("technologies", [])}
    print(f"{len(named)} technologies across {sum(1 for repo in inventory['repos'] if 'technologies' in repo)} repositories")
    for package, count in unnamed_packages(inventory, args.out, _tech_rules()):
        print(f"  not named in tech.yaml: {package} ({count} repositories)")
    return 0


def _maintain(args: argparse.Namespace) -> int:
    """Offline: work out the maintenance proposals of each mapped repository, and write MAINTENANCE.md."""
    inventory = json.loads((args.out / "inventory.json").read_text(encoding="utf-8"))
    _write_derived(inventory, args.out)
    for repo in inventory["repos"]:
        if repo.get("maintenance"):
            print(f"{repo['name']}: {', '.join(repo['maintenance'])}")
    return 0


def _references(args: argparse.Namespace) -> int:
    """Offline: check references.yaml and write REFERENCES.md (no page while the list is empty)."""
    inventory = json.loads((args.out / "inventory.json").read_text(encoding="utf-8"))
    _write_derived(inventory, args.out)
    _, problems = load_references(
        TOOL_DIR / "references.yaml",
        {repo["name"] for repo in inventory["repos"]},
        {technology.name for technology in _tech_rules().technologies},
    )
    print(f"{len(inventory.get('references', []))} outside references")
    return _problems(problems)


def _report(args: argparse.Namespace) -> int:
    """Offline: the weekly pull request's text, from the inventory before the run and the one now."""
    before = json.loads(args.base.read_text(encoding="utf-8")) if args.base.exists() else {"repos": []}
    after = json.loads((args.out / "inventory.json").read_text(encoding="utf-8"))
    problems = None
    if args.with_check:
        problems = check(args.out, TOOL_DIR / "golden", TOOL_DIR / "rules" / "tech.yaml", maintenance=True, references=TOOL_DIR / "references.yaml")
    sys.stdout.write(weekly(before, after, args.out, _carried(args.carried), problems))
    return 0


def _show(args: argparse.Namespace) -> int:
    """Offline: print one file of a mapped repository, for the repo-profile skill."""
    try:
        sys.stdout.write(show(args.out, args.cache, args.repo, args.path))
    except ShowError as err:
        print(f"not shown: {err}", file=sys.stderr)
        return 2
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="code-map", description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    commands = (("inventory", _inventory), ("index", _index), ("check", _check), ("profiles", _profiles), ("tech", _tech), ("maintain", _maintain), ("references", _references), ("report", _report), ("show", _show))
    for name, func in commands:
        command = sub.add_parser(name)
        command.add_argument("--out", type=Path, default=DEFAULT_OUT)
        command.set_defaults(func=func)
        if name == "inventory":
            command.add_argument("--org", default="dssg-nyc")
            command.add_argument("--public-only", action="store_true", help="use no token, as the weekly Action sees the organization")
            command.add_argument("--carry-over", action="store_true", help="keep a private entry this run cannot see as it was")
            command.add_argument("--carried-out", type=Path, help="write the names that were carried over to this file")
        if name == "index":
            command.add_argument("--only", nargs="*", help="index only these repositories")
            command.add_argument("--carried", type=Path, help="the file `inventory --carried-out` wrote; those are not checked out")
        if name == "report":
            command.add_argument("--base", type=Path, required=True, help="inventory.json as it was before the run")
            command.add_argument("--carried", type=Path, help="the file `inventory --carried-out` wrote")
            command.add_argument("--with-check", action="store_true", help="run the check and put its result first")
        if name == "show":
            command.add_argument("repo")
            command.add_argument("path")
        if name in ("index", "show"):
            command.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "code-map" / "checkouts")
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
