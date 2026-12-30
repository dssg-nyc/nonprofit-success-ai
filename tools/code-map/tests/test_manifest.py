from __future__ import annotations

from code_map import manifest
from code_map.inventory import build
from code_map.render import render

from conftest import FakeSource

GOOD = "schema: 1\nkind: hackathon\npartner: A Partner\nevent: Spring Hackathon, March 2027\nstack: [React, Supabase]\n"


def _by_name(inventory):
    return {repo["name"]: repo for repo in inventory["repos"]}


def test_a_good_manifest_gives_repos_yaml_keys():
    entry, ignored = manifest.read(GOOD)
    assert ignored is None
    assert entry == {
        "status": "hackathon", "partner": "A Partner", "event": "Spring Hackathon, March 2027",
        "stack": ["React", "Supabase"],
    }  # fmt: skip
    assert manifest.read("schema: 1\nkind: service\n")[0] == {"status": "active", "kind": "service"}


def test_a_manifest_that_fails_any_test_is_ignored_whole():
    address = "someone@" + "example.org"
    cases = {
        "schema: 2\nkind: service\n": "schema is not 1",
        "schema: 1\nkind: startup\n": "kind is not one of",
        "schema: 1\nkind: service\nmaintainer: A Person\n": "unknown key 'maintainer'",
        f"schema: 1\nkind: service\npartner: {address}\n": "email address or a key",
        "schema: 1\nkind: service\npartner: " + "x" * 81 + "\n": "partner is not one line",
        "schema: 1\nkind: service\npartner: '[click](http://x)'\n": "partner is not one line",
        "schema: 1\nkind: service\nstack: React\n": "stack is not a list",
        "- a\n- b\n": "not a mapping",
        "schema: [1\n": "not valid YAML",
        "schema: 1\nkind: service\n" + "# pad\n" * 1000: "larger than",
    }
    for text, reason in cases.items():
        entry, ignored = manifest.read(text)
        assert entry is None and reason in ignored, text[:40]


def test_the_manifest_sets_status_event_and_stack_without_repos_yaml(rules):
    source = FakeSource({"new-app": ["src/main.ts", ".dssg/project.yaml"]}, manifests={"new-app": GOOD})
    inventory, problems = build(source, "example-org", {}, rules)
    app = _by_name(inventory)["new-app"]
    assert problems == []
    assert (app["status"], app["kind"], app["status_source"]) == ("hackathon", None, "manifest")
    assert (app["partner"], app["event"], app["stack_stated"]) == ("A Partner", "Spring Hackathon, March 2027", ["React", "Supabase"])
    assert "Stack as the team stated it: React, Supabase." in render(inventory)


def test_repos_yaml_wins_over_the_manifest(rules):
    source = FakeSource({"new-app": ["src/main.ts", ".dssg/project.yaml"]}, manifests={"new-app": GOOD})
    yaml = {"new-app": {"status": "active", "kind": "service", "partner": "Another Partner"}}
    app = _by_name(build(source, "example-org", yaml, rules)[0])["new-app"]
    assert (app["status"], app["kind"], app["status_source"]) == ("active", "service", "repos.yaml")
    assert (app["partner"], app["event"]) == ("Another Partner", "Spring Hackathon, March 2027")


def test_a_bad_manifest_is_a_note_and_the_repository_still_needs_a_status(rules):
    source = FakeSource({"new-app": ["src/main.ts", ".dssg/project.yaml"]}, manifests={"new-app": "schema: 9\n"})
    notes: list[str] = []
    inventory, problems = build(source, "example-org", {}, rules, notes=notes)
    assert notes == ["new-app: .dssg/project.yaml is ignored: schema is not 1"]
    assert problems == ["new-app: has code but no status in repos.yaml"]
    assert "stack_stated" not in _by_name(inventory)["new-app"]


def test_a_manifest_in_a_repository_with_no_code_yet_does_not_block(rules):
    source = FakeSource({"fresh": ["README.md", ".dssg/project.yaml"]}, manifests={"fresh": GOOD})
    notes: list[str] = []
    inventory, problems = build(source, "example-org", {}, rules, notes=notes)
    fresh = _by_name(inventory)["fresh"]
    assert problems == []
    assert (fresh["status"], fresh["status_source"], fresh["event"]) == ("inactive", "rule", "Spring Hackathon, March 2027")
    assert notes == ["fresh: .dssg/project.yaml gives a status, but there is no code yet"]


def test_the_manifest_is_not_asked_for_when_the_listing_lacks_it(rules):
    class Strict(FakeSource):
        def manifest(self, name, sha):
            raise AssertionError("asked for a manifest the listing does not show")

    assert build(Strict({"app": ["src/main.ts"]}), "example-org", {"app": {"status": "hackathon"}}, rules)[1] == []


def test_the_template_carries_a_manifest_the_reader_accepts():
    from pathlib import Path

    template = Path(__file__).resolve().parents[1] / "template"
    text = (template / manifest.PATH).read_text(encoding="utf-8")
    assert manifest.read(text) == ({"status": "hackathon"}, None)
    filled = text.replace("# partner:", "partner:").replace("# event:", "event:").replace("# stack:", "stack:")
    entry, ignored = manifest.read(filled)
    assert ignored is None and entry["stack"] == ["React", "Supabase"] and entry["event"] == "Name of the hackathon, Month Year"
