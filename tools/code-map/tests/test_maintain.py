from __future__ import annotations

from code_map.check import check
from code_map.index import RepoIndex, write
from code_map.inventory import dumps
from code_map.maintain import MAINTENANCE_FILE, as_of, link_maintenance, proposals, render_maintenance
from code_map.render import render


def _file(path: str, work: str | None = None) -> dict:
    return {"path": path, "language": None, "loc": 1, "role": None, "work": work, "rule": None, "also": []}


def _repo(**changes) -> dict:
    repo = {
        "name": "app", "url": "https://github.com/example-org/app", "visibility": "public",
        "description": "about app", "license": None, "status": "active", "kind": "service",
        "pushed_at": "2026-06-01", "status_confirmed": True,
    }  # fmt: skip
    return repo | changes


COMPLETE = [_file("README.md"), _file("LICENSE"), _file(".github/workflows/ci.yml"), _file("tests/test_a.py", "tests")]


def test_a_complete_recent_service_has_no_proposals():
    assert proposals(_repo(), COMPLETE, "2026-06-30") == []


def test_each_check_finds_what_is_missing():
    assert proposals(_repo(description=""), [_file("docs/README.md"), _file("src/a.py")], "2026-12-30") == [
        "readme", "description", "license", "ci", "tests", "quiet",
    ]  # fmt: skip


def test_a_license_github_names_or_a_license_file_is_enough():
    bare = [_file("README.md"), _file(".github/workflows/ci.yml"), _file("a.test.ts", "tests")]
    assert proposals(_repo(), bare, None) == ["license"]
    assert proposals(_repo(license="MIT"), bare, None) == []
    assert proposals(_repo(), [*bare, _file("LICENSE.md")], None) == []


def test_quiet_counts_from_the_newest_push_in_the_organization():
    inventory = {"repos": [_repo(pushed_at="2026-01-01"), _repo(name="b", pushed_at="2026-07-04"), _repo(name="c", pushed_at=None)]}
    assert as_of(inventory) == "2026-07-04"
    assert proposals(_repo(pushed_at="2026-01-01"), COMPLETE, "2026-07-04") == ["quiet"]
    assert proposals(_repo(pushed_at="2026-01-03"), COMPLETE, "2026-07-04") == []


def test_only_a_service_gets_proposals():
    bare = [_file("src/a.py")]
    assert proposals(_repo(status="hackathon", kind=None, description="", pushed_at="2020-01-01"), bare, "2026-12-30") == []
    assert proposals(_repo(kind="website"), bare, None) == []
    assert proposals(_repo(status="inactive"), bare, None) == []


def test_the_page_names_the_issue_text_and_files_nothing(tmp_path):
    write(RepoIndex(), tmp_path / "repos" / "app")
    (tmp_path / "repos" / "app" / "files.jsonl").write_text('{"path": "src/a.py", "work": "backend"}\n', encoding="utf-8")
    inventory = {
        "organization": "example-org",
        "repos": [
            _repo(languages_code_lines={}, status_confirmed=False),
            _repo(name="old", status="inactive", kind=None, maintenance=["readme"]),
            _repo(name="site", kind="website", languages_code_lines={}, maintenance=["license"]),
        ],
    }
    (tmp_path / "repos" / "site").mkdir()
    (tmp_path / "repos" / "site" / "files.jsonl").write_text('{"path": "index.html", "work": "frontend"}\n', encoding="utf-8")
    link_maintenance(inventory, tmp_path)
    assert inventory["repos"][0]["maintenance"] == ["readme", "license", "ci", "tests"]
    assert "maintenance" not in inventory["repos"][1]
    assert "maintenance" not in inventory["repos"][2]
    page = render_maintenance(inventory, tmp_path)
    assert "**Nothing here is filed anywhere.**" in page
    assert "| [app](https://github.com/example-org/app) | no profile yet | Add a README; Choose a license; Add a CI check; Add a first test |" in page
    assert "[site]" not in page.split("## Upkeep")[0]
    assert "### Add a first test" in page and "### Confirm it still runs" not in page
    assert "- Status proposed and not confirmed by anyone: [app]" in page
    assert "0 improvements from reviews and 4 from fixed checks, across 1 services (1 fail at least one check)." in page
    assert "## From the review" not in page

    (tmp_path / "repos" / "app" / "profile.md").write_text(
        "# app\n\n## State\n- not this one\n\n## What to improve\n- Retry the upload: `src/a.py`. It gives up on the first error.\n",
        encoding="utf-8",
    )
    page = render_maintenance(inventory, tmp_path)
    assert "| [app](https://github.com/example-org/app) | 1 below |" in page
    assert "- Retry the upload: `src/a.py`. It gives up on the first error." in page
    assert "not this one" not in page
    assert "1 improvements from reviews" in page


def test_check_catches_stale_proposals_and_a_stale_page(tmp_path, source, repos_yaml, rules):
    from code_map.check import indexed
    from code_map.inventory import build

    inventory, _ = build(source, "example-org", repos_yaml, rules)
    for repo in inventory["repos"]:
        if indexed(repo):
            write(RepoIndex(), tmp_path / "repos" / repo["name"])
            repo["languages_code_lines"] = {}
            repo["work"] = {}
    link_maintenance(inventory, tmp_path)
    (tmp_path / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    (tmp_path / "INDEX.md").write_text(render(inventory), encoding="utf-8")
    (tmp_path / MAINTENANCE_FILE).write_text(render_maintenance(inventory, tmp_path), encoding="utf-8")
    assert check(tmp_path, maintenance=True) == []

    (tmp_path / MAINTENANCE_FILE).write_text("# edited by hand\n", encoding="utf-8")
    assert check(tmp_path, maintenance=True) == ["MAINTENANCE.md does not match inventory.json; run `make code-map-maintain`"]

    next(repo for repo in inventory["repos"] if repo["name"] == "zeta-app")["maintenance"] = []
    (tmp_path / "inventory.json").write_text(dumps(inventory), encoding="utf-8")
    (tmp_path / MAINTENANCE_FILE).write_text(render_maintenance(inventory, tmp_path), encoding="utf-8")
    assert check(tmp_path, maintenance=True)[0] == (
        "zeta-app: maintenance proposals do not match the code map; run `make code-map-maintain`"
    )
