from __future__ import annotations

from code_map.references import link_references, load, render_references
from code_map.render import render

REPOS = {"our-app", "our-site"}
TECH = {"Supabase", "Streamlit"}

GOOD = """
references:
  - name: Zeta Project
    url: https://github.com/example/zeta
    what: A tracker for public records requests.
    technologies: [Supabase]
    work: [backend]
    borrow:
      - repo: our-app
        why: Its request queue is the part our app lacks.
  - name: Alpha Project
    url: https://example.org/alpha
    what: A dashboard of street safety data.
    similar_to:
      - repo: our-site
        why: Both map open city data.
"""


def _load(tmp_path, text):
    path = tmp_path / "references.yaml"
    path.write_text(text, encoding="utf-8")
    return load(path, REPOS, TECH)


def test_an_empty_list_is_no_entries_and_no_problem(tmp_path):
    assert _load(tmp_path, "# nothing yet\nreferences: []\n") == ([], [])
    assert _load(tmp_path, "") == ([], [])


def test_good_entries_are_sorted_and_rendered_with_our_repositories_linked(tmp_path):
    entries, problems = _load(tmp_path, GOOD)
    assert problems == []
    assert [entry["name"] for entry in entries] == ["Alpha Project", "Zeta Project"]
    inventory = {"organization": "example-org", "repos": [{"name": n, "url": f"https://github.com/example-org/{n}"} for n in sorted(REPOS)]}
    link_references(inventory, entries)
    page = render_references(inventory)
    assert "## [Zeta Project](https://github.com/example/zeta)" in page
    assert "- Shares with ours: Supabase." in page
    assert "- Could be borrowed by [our-app](https://github.com/example-org/our-app): Its request queue is the part our app lacks." in page
    assert "- Similar to [our-site](https://github.com/example-org/our-site): Both map open city data." in page
    link_references(inventory, [])
    assert "references" not in inventory


def test_an_entry_must_use_our_names_and_name_one_of_our_repositories(tmp_path):
    address = "someone@" + "example.org"
    bad = f"""
references:
  - name: No Link To Us
    url: https://example.org/a
    what: Something.
  - name: Wrong Names
    url: http://example.org/b
    what: Something.
    technologies: [Fortran]
    work: [marketing]
    maintainer: {address}
    borrow:
      - repo: not-ours
        why: A reason.
      - repo: our-app
"""
    entries, problems = _load(tmp_path, bad)
    assert entries == []
    text = "\n".join(problems)
    for expected in (
        "email address",
        "No Link To Us: names none of our repositories in similar_to or borrow",
        "Wrong Names: unknown key 'maintainer'",
        "Wrong Names: url is not an https address",
        "Wrong Names: technology 'Fortran' is not a name in rules/tech.yaml",
        "Wrong Names: work 'marketing' is not one of",
        "Wrong Names: borrow names 'not-ours', which is not a repository in the inventory",
        "Wrong Names: borrow for our-app has no one-line reason",
    ):
        assert expected in text, expected


def test_more_than_ten_entries_is_a_problem(tmp_path):
    one = "  - name: P{0}\n    url: https://example.org/{0}\n    what: W.\n    borrow:\n      - repo: our-app\n        why: Y.\n"
    entries, problems = _load(tmp_path, "references:\n" + "".join(one.format(i) for i in range(11)))
    assert len(entries) == 11 and problems == ["references.yaml: more than 10 entries; a list nobody curates is worse than none"]


def test_the_index_links_the_page_only_when_there_are_entries(tmp_path, source, repos_yaml, rules):
    from code_map.inventory import build

    inventory, _ = build(source, "example-org", repos_yaml, rules)
    assert "REFERENCES.md" not in render(inventory)
    inventory["references"] = [{"name": "x"}]
    assert "[REFERENCES.md](REFERENCES.md)" in render(inventory)
