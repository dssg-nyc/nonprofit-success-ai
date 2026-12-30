from __future__ import annotations

from code_map.inventory import build, dumps
from code_map.report import weekly

from conftest import FakeSource


def _repo(name: str, **changes) -> dict:
    repo = {
        "name": name, "status": "active", "kind": "service", "visibility": "public", "partner": None,
        "event": None, "replaced_by": None, "indexed_commit": "a" * 40,
    }  # fmt: skip
    return repo | changes


def test_a_week_with_no_change_says_only_the_totals(tmp_path):
    same = {"repos": [_repo("app", languages_code_lines={}, maintenance=["license"])]}
    (tmp_path / "repos" / "app").mkdir(parents=True)
    (tmp_path / "repos" / "app" / "profile.md").write_text("# app\nProfiled: 2026-12-30 at commit aaaaaaaaaaaa. Status: active. Kind: service.\n")
    text = weekly(same, same, tmp_path, set(), [])
    assert "###" not in text
    assert "`code-map check` passes on this branch." in text
    assert "1 maintenance proposals are open in all; see `code-map/MAINTENANCE.md`." in text


def test_the_report_lists_what_a_person_has_to_do(tmp_path):
    before = {
        "repos": [
            _repo("app", languages_code_lines={}, maintenance=["license", "ci"]),
            _repo("old-tool"),
            _repo("gone"),
            _repo("secret", visibility="private"),
        ]
    }
    after = {
        "repos": [
            _repo("app", languages_code_lines={}, maintenance=["license", "tests"], indexed_commit="b" * 40, partner="A Partner"),
            _repo("old-tool", status="inactive", kind=None, replaced_by="app"),
            _repo("secret", visibility="private"),
            _repo("brand-new", status=None, kind=None),
        ]
    }
    (tmp_path / "repos" / "app").mkdir(parents=True)
    (tmp_path / "repos" / "app" / "profile.md").write_text("# app\nProfiled: 2026-12-30 at commit aaaaaaaaaaaa. Status: active. Kind: service.\n")
    text = weekly(before, after, tmp_path, {"secret"}, ["app: profile.md names `src/x.ts`, which files.jsonl does not list"])

    assert text.index("### The check fails: fix before merging") < text.index("### Not refreshed")
    assert "as the last maintainer's run left them: `secret`." in text
    assert "- `brand-new` has code and no line in `tools/code-map/repos.yaml`, and no manifest." in text
    assert "- `brand-new`: no status yet" in text
    assert "### No longer in the organization\n\n- `gone`" in text
    assert "- `app`: partner was not set, is now A Partner" in text
    assert "- `old-tool` became inactive, replaced by `app`. A retrospective is due" in text
    assert "- `app`: aaaaaaaaaaaa to bbbbbbbbbbbb" in text
    assert "- `app`: the profile was written at aaaaaaaaaaaa; the map is now at bbbbbbbbbbbb." in text
    assert "### Maintenance proposals that are new this week\n\n- `app`: Add a first test" in text
    assert "### Maintenance proposals that no longer apply\n\n- `app`: Add a CI check" in text


def test_a_private_entry_the_run_cannot_see_is_carried_over_unchanged(rules):
    full = FakeSource({"open-app": ["src/main.ts"], "closed-app": ["src/main.ts"]}, private=("closed-app",))
    yaml = {"open-app": {"status": "hackathon"}, "closed-app": {"status": "active", "kind": "service", "pushed_from": "open-app"}}
    before, problems = build(full, "example-org", yaml, rules)
    assert problems == []
    kept = next(repo for repo in before["repos"] if repo["name"] == "closed-app") | {"languages_code_lines": {"TypeScript": 1.0}}
    previous = [kept if repo["name"] == "closed-app" else repo for repo in before["repos"]]

    public = FakeSource({"open-app": ["src/main.ts"]})
    assert any("closed-app: in repos.yaml but not returned by GitHub" in p for p in build(public, "example-org", yaml, rules)[1])

    carried: list[str] = []
    after, problems = build(public, "example-org", yaml, rules, carry_over=previous, carried=carried)
    assert problems == [] and carried == ["closed-app"]
    assert [repo["name"] for repo in after["repos"]] == ["closed-app", "open-app"]
    assert next(repo for repo in after["repos"] if repo["name"] == "closed-app") == kept


def test_a_public_entry_that_vanished_is_not_carried_over(rules):
    before, _ = build(FakeSource({"a": ["src/main.ts"], "b": ["src/main.ts"]}), "example-org", {"a": {"status": "hackathon"}, "b": {"status": "hackathon"}}, rules)
    notes: list[str] = []
    after, problems = build(FakeSource({"a": ["src/main.ts"]}), "example-org", {"a": {"status": "hackathon"}}, rules, carry_over=before["repos"], notes=notes)
    assert [repo["name"] for repo in after["repos"]] == ["a"] and problems == []
    assert notes == ["b: was public and GitHub no longer returns it; its entry is removed"]


def test_key_order_does_not_depend_on_which_step_ran_first():
    one = {"repos": [{"name": "a", "profile": "p", "work": {}, "languages_code_lines": {}}]}
    two = {"repos": [{"name": "a", "languages_code_lines": {}, "work": {}, "profile": "p"}]}
    assert dumps(one) == dumps(two)
