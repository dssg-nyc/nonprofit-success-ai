from code_map.check import check, indexed
from code_map.index import RepoIndex, write
from code_map.inventory import build, dumps
from code_map.render import render


def _by_name(inventory):
    return {repo["name"]: repo for repo in inventory["repos"]}


def test_build(source, repos_yaml, rules):
    inventory, problems = build(source, "example-org", repos_yaml, rules)
    assert problems == []
    assert [repo["name"] for repo in inventory["repos"]] == ["Alpha-notes", "docs-only", "empty", "zeta-app"]

    repos = _by_name(inventory)
    app = repos["zeta-app"]
    assert (app["status"], app["kind"], app["has_code"], app["code_files"], app["data_files"]) == (
        "active", "service", True, 1, 1,
    )  # fmt: skip
    assert app["pushed_at"] == "2026-01-02"
    assert app["languages_github"] == {"TypeScript": 0.9, "CSS": 0.1}
    assert app["partner"] == "A Partner"

    assert repos["Alpha-notes"]["inactive_reason"] == "README only"
    assert repos["docs-only"]["inactive_reason"] == "no code"
    empty = repos["empty"]
    assert (empty["inactive_reason"], empty["indexed_commit"], empty["languages_github"]) == ("no commits", None, {})
    assert empty["visibility"] == "private"


def test_no_file_path_reaches_the_inventory(source, repos_yaml, rules):
    text = dumps(build(source, "example-org", repos_yaml, rules)[0])
    for path in (".env", "people.csv", "brief.docx", "main.ts"):
        assert path not in text


def test_same_input_same_bytes(source, repos_yaml, rules):
    first = dumps(build(source, "example-org", repos_yaml, rules)[0])
    second = dumps(build(source, "example-org", repos_yaml, rules)[0])
    assert first == second


def test_code_without_status_is_a_problem(source, rules):
    inventory, problems = build(source, "example-org", {}, rules)
    assert _by_name(inventory)["zeta-app"]["status"] is None
    assert problems == ["zeta-app: has code but no status in repos.yaml"]
    assert "## Not yet labelled" in render(inventory)


def test_repo_missing_from_github_is_a_problem(source, repos_yaml, rules):
    _, problems = build(source, "example-org", {**repos_yaml, "gone": {"status": "hackathon"}}, rules)
    assert any("gone: in repos.yaml but not returned by GitHub" in problem for problem in problems)


def test_pushed_from_must_name_a_repository(source, rules):
    entry = {"zeta-app": {"status": "active", "kind": "service", "pushed_from": "nowhere"}}
    assert build(source, "example-org", entry, rules)[1] == [
        "zeta-app: pushed_from names 'nowhere', which is not in the organization"
    ]


def test_render_groups_by_status(source, repos_yaml, rules):
    page = render(build(source, "example-org", repos_yaml, rules)[0])
    assert page.index("## Active") < page.index("## Inactive")
    assert "## Hackathon" not in page
    assert "[empty](https://github.com/example-org/empty) (private)" in page
    assert "| README only |" in page
    assert "Built for A Partner." in page


def _write(tmp_path, source, repos_yaml, rules):
    inventory, _ = build(source, "example-org", repos_yaml, rules)
    for repo in inventory["repos"]:
        if indexed(repo):
            write(RepoIndex(), tmp_path / "repos" / repo["name"])
            repo["languages_code_lines"] = {}
            repo["work"] = {}
    (tmp_path / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    (tmp_path / "INDEX.md").write_text(render(inventory), encoding="utf-8")


def test_check_passes_on_fresh_output(tmp_path, source, repos_yaml, rules):
    _write(tmp_path, source, repos_yaml, rules)
    assert check(tmp_path) == []


def test_check_catches_a_stale_index(tmp_path, source, repos_yaml, rules):
    _write(tmp_path, source, repos_yaml, rules)
    (tmp_path / "INDEX.md").write_text("# edited by hand\n", encoding="utf-8")
    assert check(tmp_path) == ["INDEX.md does not match inventory.json; run `make code-map`"]


def test_check_catches_an_unlabelled_repository(tmp_path, source, rules):
    _write(tmp_path, source, {}, rules)
    assert any("zeta-app: status is None" in problem for problem in check(tmp_path))


def test_check_runs_the_leak_test(tmp_path, source, repos_yaml, rules):
    _write(tmp_path, source, repos_yaml, rules)
    (tmp_path / "repos").mkdir(exist_ok=True)
    (tmp_path / "repos" / "files.jsonl").write_text('{"owner": "someone@' + 'example.org"}\n', encoding="utf-8")
    assert check(tmp_path) == ["leak test: email address in repos/files.jsonl, line 1"]
