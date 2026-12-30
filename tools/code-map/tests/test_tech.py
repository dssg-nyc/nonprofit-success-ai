from __future__ import annotations

from pathlib import Path

import pytest

from code_map.check import check, indexed
from code_map.index import RepoIndex, write
from code_map.inventory import build, dumps
from code_map.render import render
from code_map.tech import TECH_FILE, TechRules, link_technologies, render_tech, unnamed_packages

TOOL_DIR = Path(__file__).resolve().parents[1]
RULES = TOOL_DIR / "rules" / "tech.yaml"

YAML = """
groups: [Stores, Hosting]
technologies:
  - {name: Vercel, group: Hosting, packages: ["@vercel/*"], paths: ['(^|/)vercel\\.json$']}
  - {name: Supabase, group: Stores, packages: [supabase, "@supabase/*"]}
"""


def _import(from_file: str, package: str) -> dict:
    return {"type": "import", "from_file": from_file, "to_file": None, "to_package": package}


def _file(path: str) -> dict:
    return {"path": path, "language": None, "loc": 1, "role": None, "work": None, "rule": None, "also": []}


@pytest.fixture
def tech(tmp_path) -> TechRules:
    path = tmp_path / "tech.yaml"
    path.write_text(YAML, encoding="utf-8")
    return TechRules.load(path)


def test_the_real_rules_load():
    rules = TechRules.load(RULES)
    assert rules.names("@supabase/supabase-js") and not rules.names("left-pad")


def test_a_technology_is_found_by_import_or_by_path_and_counts_files_once(tech):
    files = [_file("vercel.json"), _file("api/a.ts"), _file("api/b.ts")]
    edges = [
        _import("api/a.ts", "@supabase/supabase-js"),
        _import("api/a.ts", "@supabase/ssr"),
        _import("api/b.ts", "supabase"),
        _import("vercel.json", "@vercel/node"),
        {"type": "call", "from_file": "api/a.ts", "to_file": "api/b.ts", "to_package": "@vercel/node"},
    ]
    # In the order of `groups`, not of the entries; a file that shows a technology twice counts once.
    assert tech.used(files, edges) == [
        {"name": "Supabase", "group": "Stores", "files": 2},
        {"name": "Vercel", "group": "Hosting", "files": 1},
    ]
    assert tech.used([_file("src/main.py")], [_import("src/main.py", "requests")]) == []


@pytest.mark.parametrize(
    ("entry", "message"),
    [
        ("{name: X, group: Nowhere, packages: [x]}", "which `groups` does not list"),
        ("{name: X, group: Stores}", "names no package and no path"),
        ("{name: Supabase, group: Stores, packages: [x]}", "share a name"),
    ],
)
def test_a_rule_file_with_a_mistake_does_not_load(tmp_path, entry, message):
    path = tmp_path / "tech.yaml"
    path.write_text(YAML + f"  - {entry}\n", encoding="utf-8")
    with pytest.raises(ValueError, match=message):
        TechRules.load(path)


def _published(tmp_path, source, repos_yaml, rules, tech):
    """The fixture organization, with one mapped repository that imports Supabase."""
    inventory, _ = build(source, "example-org", repos_yaml, rules)
    for repo in inventory["repos"]:
        if indexed(repo):
            index = RepoIndex()
            index.files = [_file("src/main.ts")]
            index.edges = [_import("src/main.ts", "@supabase/supabase-js"), _import("src/main.ts", "left-pad")]
            write(index, tmp_path / "repos" / repo["name"])
            repo["languages_code_lines"] = {}
            repo["work"] = {}
    link_technologies(inventory, tmp_path, tech)
    (tmp_path / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    (tmp_path / "INDEX.md").write_text(render(inventory), encoding="utf-8")
    (tmp_path / TECH_FILE).write_text(render_tech(inventory), encoding="utf-8")
    return inventory


def test_only_a_mapped_repository_carries_technologies_and_the_page_lists_it(tmp_path, source, repos_yaml, rules, tech):
    inventory = _published(tmp_path, source, repos_yaml, rules, tech)
    by_name = {repo["name"]: repo for repo in inventory["repos"]}
    assert by_name["zeta-app"]["technologies"] == [{"name": "Supabase", "group": "Stores", "files": 1}]
    assert all("technologies" not in repo for name, repo in by_name.items() if name != "zeta-app")

    page = render_tech(inventory)
    assert "### Stores" in page and "### Hosting" not in page
    assert "| Supabase | [zeta-app](repos/zeta-app/) (1 file) |" in page
    assert "| [zeta-app](repos/zeta-app/) | active | Supabase |" in page
    assert unnamed_packages(inventory, tmp_path, tech, at_least=1) == [("left-pad", 1)]


def test_check_catches_a_stale_page_a_stale_list_and_a_changed_rule(tmp_path, source, repos_yaml, rules, tech):
    inventory = _published(tmp_path, source, repos_yaml, rules, tech)
    rules_path = tmp_path / "tech.yaml"
    assert check(tmp_path, tech_rules=rules_path) == []

    (tmp_path / TECH_FILE).write_text("edited\n", encoding="utf-8")
    assert check(tmp_path, tech_rules=rules_path) == [f"{TECH_FILE} does not match inventory.json; run `make code-map-tech`"]
    (tmp_path / TECH_FILE).unlink()
    assert check(tmp_path, tech_rules=rules_path) == [f"{TECH_FILE} does not exist; run `make code-map-tech`"]
    (tmp_path / TECH_FILE).write_text(render_tech(inventory), encoding="utf-8")

    # A rule that changes without the output being rebuilt is caught in both places.
    rules_path.write_text(YAML.replace("[Stores, Hosting]", "[Hosting, Stores]").replace("name: Supabase", "name: Supabase (hosted)"), encoding="utf-8")
    problems = check(tmp_path, tech_rules=rules_path)
    assert "zeta-app: technologies do not match edges.jsonl and tech.yaml; run `make code-map-tech`" in problems
    assert "inventory.json: technology_groups does not match tech.yaml; run `make code-map-tech`" in problems
