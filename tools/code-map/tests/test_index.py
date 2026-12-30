import json

import pytest

from pathlib import Path

from code_map.check import check
from code_map.classify import Classifier
from code_map.index import MAX_AMBIGUOUS, code_line_shares, dumps_jsonl, index_repo, write

TOOL_DIR = Path(__file__).resolve().parents[1]

FILES = {
    "README.md": "# Demo\n\ntext\n",
    ".env": "API_KEY=from-the-env-file\n",
    "data/people.csv": "name,phone\nROW-jane,555-0100\n",
    "export.csv": "name\nROW-root\n",
    "app/__init__.py": "",
    "app/main.py": (
        "import requests\nimport os\nfrom app.store import save\nfrom . import util\n\n"
        "def run(rows):\n    util.clean(rows)\n    return save(rows)\n"
    ),
    "app/store.py": (
        "def save(rows):\n"
        '    """Written by someone@' + 'example.org for the pilot."""\n'
        "    return rows\n"
    ),
    "app/util.py": "def clean(rows):\n    return rows\n",
    "pages/report.py": "import streamlit as st\n\nst.title('x')\n",
    "api/health.ts": "import { ok } from '../src/lib/http.js';\nexport default function handler() { return ok(); }\n",
    "api/_helper.ts": "export const x = 1;\n",
    "src/lib/http.ts": "export function ok() { return 1; }\n",
    "src/lib/index.ts": "export * from './http';\n",
    "src/App.tsx": (
        "import { ok } from '@/lib';\nimport { z } from 'zod';\nimport fs from 'node:fs';\n"
        "export function App() { ok(); return <Panel />; }\n"
    ),
    "src/Panel.tsx": "export function Panel() { return null; }\n",
    "supabase/migrations/0001.sql": "create table grants (id int);\n",
    "dist/bundle.js": "function built() {}\n",
}


@pytest.fixture
def repo(tmp_path):
    for path, text in FILES.items():
        target = tmp_path / "repo" / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
    return tmp_path / "repo"


def _edges(index, kind):
    return [e for e in index.edges if e["type"] == kind]


def test_files_list_data_by_path_only_and_leave_out_secrets_and_generated(repo, rules):
    index = index_repo(repo, rules)
    files = {f["path"]: f for f in index.files}
    assert ".env" not in files
    assert "dist/bundle.js" not in files
    assert files["data/people.csv"] == {"path": "data/people.csv", "language": None, "loc": None, "role": "data", "format": "csv"}
    assert files["app/main.py"]["language"] == "python"
    assert files["app/main.py"]["loc"] == 7
    assert files["README.md"]["language"] == "markdown"
    assert [f["path"] for f in index.files] == sorted(files)


def test_nothing_from_a_data_or_secret_file_reaches_the_output(repo, rules, tmp_path):
    write(index_repo(repo, rules), tmp_path / "out")
    text = "".join(path.read_text(encoding="utf-8") for path in (tmp_path / "out").iterdir())
    assert "ROW-" not in text
    assert "555-0100" not in text
    assert "from-the-env-file" not in text


def test_text_that_looks_like_an_address_is_removed(repo, rules):
    index = index_repo(repo, rules)
    save = next(s for s in index.symbols if s["name"] == "save")
    assert save["doc"] is None
    assert "example.org" not in dumps_jsonl(index.symbols)


def test_python_imports_resolve_to_files_or_packages(repo, rules):
    imports = {(e["to_file"], e["to_package"]) for e in _edges(index_repo(repo, rules), "import") if e["from_file"] == "app/main.py"}
    assert imports == {("app/store.py", None), ("app/util.py", None), (None, "requests")}  # os: standard library


def test_typescript_imports_resolve_through_alias_index_and_js_suffix(repo, rules):
    edges = _edges(index_repo(repo, rules), "import")
    app = {(e["to_file"], e["to_package"]) for e in edges if e["from_file"] == "src/App.tsx"}
    assert app == {("src/lib/index.ts", None), (None, "zod")}  # node:fs is built in
    assert {e["to_file"] for e in edges if e["from_file"] == "api/health.ts"} == {"src/lib/http.ts"}


def test_calls_resolve_through_imports_and_reexports(repo, rules):
    calls = {(e["from_file"], e["from_symbol"], e["to_file"], e["to_symbol"], e["resolution"]) for e in _edges(index_repo(repo, rules), "call")}
    assert ("app/main.py", "run", "app/store.py", "save", "exact") in calls
    assert ("app/main.py", "run", "app/util.py", "clean", "exact") in calls
    assert ("src/App.tsx", "App", "src/lib/http.ts", "ok", "exact") in calls
    assert ("src/App.tsx", "App", "src/Panel.tsx", "Panel", "exact") in calls
    assert ("api/health.ts", "handler", "src/lib/http.ts", "ok", "exact") in calls


def test_a_name_defined_in_several_files_is_ambiguous_or_dropped(tmp_path, rules):
    root = tmp_path / "many"
    root.mkdir()
    for i in range(2):
        (root / f"a{i}.py").write_text("def twice(): ...\n")
    for i in range(MAX_AMBIGUOUS + 1):
        (root / f"b{i}.py").write_text("def crowd(): ...\n")
    (root / "caller.py").write_text("def go():\n    twice()\n    crowd()\n")
    calls = [(e["to_file"], e["to_symbol"], e["resolution"]) for e in _edges(index_repo(root, rules), "call")]
    assert calls == [("a0.py", "twice", "ambiguous"), ("a1.py", "twice", "ambiguous")]


def test_routes_and_tables_are_symbols(repo, rules):
    index = index_repo(repo, rules)
    found = {(s["file"], s["name"], s["kind"]) for s in index.symbols if s["kind"] in ("route", "table")}
    assert found == {
        ("api/health.ts", "/api/health", "route"),
        ("pages/report.py", "/report", "route"),
        ("supabase/migrations/0001.sql", "grants", "table"),
    }


def test_a_single_page_streamlit_app_is_one_route(tmp_path, rules):
    root = tmp_path / "dash"
    (root / ".streamlit").mkdir(parents=True)
    (root / ".streamlit" / "config.toml").write_text("[theme]\n")
    (root / "app.py").write_text("from ui import render\nrender()\n")
    (root / "ui.py").write_text("import streamlit as st\ndef render(): st.title('x')\n")
    routes = [(s["file"], s["name"]) for s in index_repo(root, rules).symbols if s["kind"] == "route"]
    assert routes == [("app.py", "/")]


def test_same_input_same_bytes_and_shares_by_lines(repo, rules, tmp_path):
    first, second = index_repo(repo, rules), index_repo(repo, rules)
    for a, b in ((first.files, second.files), (first.symbols, second.symbols), (first.edges, second.edges)):
        assert dumps_jsonl(a) == dumps_jsonl(b)
    assert first.languages_code_lines == code_line_shares(first.files)
    assert abs(sum(first.languages_code_lines.values()) - 1) < 0.01
    assert "markdown" not in first.languages_code_lines


def _published(tmp_path, repo, rules, **entry):
    index = index_repo(repo, rules, Classifier.load(TOOL_DIR / "rules" / "classify.yaml"))
    out = tmp_path / "published"
    write(index, out / "repos" / "demo")
    inventory = {"repos": [{"name": "demo", "status": "active", "languages_code_lines": index.languages_code_lines, "work": index.work} | entry]}
    return out, inventory


def test_check_repo_accepts_fresh_output_and_catches_edits(tmp_path, repo, rules):
    from code_map.check import _check_repo

    out, inventory = _published(tmp_path, repo, rules)
    directory = out / "repos" / "demo"
    assert _check_repo(inventory["repos"][0], directory) == []

    (directory / "edges.jsonl").unlink()
    assert _check_repo(inventory["repos"][0], directory) == ["demo: repos/demo/edges.jsonl is missing; run `make code-map`"]


def test_check_repo_catches_stale_shares(tmp_path, repo, rules):
    from code_map.check import _check_repo

    out, inventory = _published(tmp_path, repo, rules, languages_code_lines={"python": 1.0})
    assert _check_repo(inventory["repos"][0], out / "repos" / "demo") == [
        "demo: languages_code_lines does not match files.jsonl; run `make code-map`"
    ]


def test_golden_answer_is_compared_with_the_published_map(tmp_path, repo, rules):
    from code_map.check import _check_golden

    out, _ = _published(tmp_path, repo, rules)
    golden = tmp_path / "golden"
    golden.mkdir()
    answer = {
        "repo": "demo",
        "file": "app/main.py",
        "symbols": [["run", "function", True, "run(rows)"]],
        "imports": ["requests", "app/util.py", "app/store.py"],
        "calls": [["run", "app/util.py", "clean"], ["run", "app/store.py", "save"]],
    }
    (golden / "python.json").write_text(json.dumps(answer))
    assert _check_golden(out, golden) == []

    answer["calls"].pop()
    (golden / "python.json").write_text(json.dumps(answer))
    assert len(_check_golden(out, golden)) == 1
    assert "calls of demo/app/main.py differ" in _check_golden(out, golden)[0]


def test_check_refuses_a_directory_for_a_repository_that_is_not_indexed(tmp_path):
    (tmp_path / "repos" / "gone").mkdir(parents=True)
    (tmp_path / "inventory.json").write_text("{}")
    assert any("gone: has a directory under repos/" in problem for problem in check(tmp_path))
