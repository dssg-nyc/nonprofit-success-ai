"""`code-map inventory` lists the repositories, `code-map index` maps the code of each active
and hackathon one (both need GitHub access), and `code-map check` verifies the result offline.
`code-map show` prints one mapped file for the profile skill; `code-map profiles` and
`code-map tech` rewrite what is derived from the committed files (profile links, the
technologies of each repository, INDEX.md and TECH.md). All three are offline."""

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
from code_map.profile import ShowError, link_profiles, show
from code_map.render import render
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


def _report(problems: list[str]) -> int:
    for problem in problems:
        print(f"  - {problem}", file=sys.stderr)
    return 1 if problems else 0


def _tech_rules() -> TechRules:
    return TechRules.load(TOOL_DIR / "rules" / "tech.yaml")


def _write_derived(inventory: dict, out: Path) -> None:
    """Everything that is read back from the committed files, then the three pages' sources."""
    link_profiles(inventory, out)
    link_technologies(inventory, out, _tech_rules())
    (out / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    (out / "INDEX.md").write_text(render(inventory), encoding="utf-8")
    (out / TECH_FILE).write_text(render_tech(inventory), encoding="utf-8")


def _inventory(args: argparse.Namespace) -> int:
    token = _token()
    if token is None:
        print("no GitHub token: only public repositories are visible to this run", file=sys.stderr)
    repos_yaml = yaml.safe_load((TOOL_DIR / "repos.yaml").read_text(encoding="utf-8")) or {}
    rules = SkipRules.load(TOOL_DIR / "rules" / "skip.yaml")
    try:
        inventory, problems = build(GitHub(args.org, token), args.org, repos_yaml, rules)
    except GitHubError as err:
        print(f"GitHub: {err}", file=sys.stderr)
        return 2

    # A run that cannot see a repository named in repos.yaml would silently delete its
    # entry. Write nothing in that case.
    if any("not returned by GitHub" in problem for problem in problems):
        print("nothing written:", file=sys.stderr)
        return _report(problems)

    args.out.mkdir(parents=True, exist_ok=True)
    # Phase 2's line shares stay with an entry only while its commit is the one that was indexed.
    previous_path = args.out / "inventory.json"
    previous = json.loads(previous_path.read_text(encoding="utf-8"))["repos"] if previous_path.exists() else []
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
    return _report(problems)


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
    return _report(failed)


def _check(args: argparse.Namespace) -> int:
    problems = check(args.out, TOOL_DIR / "golden", TOOL_DIR / "rules" / "tech.yaml")
    if not problems:
        print(f"{args.out}: ok")
    return _report(problems)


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
    commands = (("inventory", _inventory), ("index", _index), ("check", _check), ("profiles", _profiles), ("tech", _tech), ("show", _show))
    for name, func in commands:
        command = sub.add_parser(name)
        command.add_argument("--out", type=Path, default=DEFAULT_OUT)
        command.set_defaults(func=func)
        if name == "inventory":
            command.add_argument("--org", default="dssg-nyc")
        if name == "index":
            command.add_argument("--only", nargs="*", help="index only these repositories")
        if name == "show":
            command.add_argument("repo")
            command.add_argument("path")
        if name in ("index", "show"):
            command.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "code-map" / "checkouts")
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
