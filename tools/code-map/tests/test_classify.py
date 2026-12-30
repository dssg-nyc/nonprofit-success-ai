from pathlib import Path

import pytest

from code_map.check import _check_repo
from code_map.classify import Classifier, classify, work_shares
from code_map.index import index_repo, write

TOOL_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def classifier():
    return Classifier.load(TOOL_DIR / "rules" / "classify.yaml")


@pytest.mark.parametrize(
    ("path", "language", "packages", "expected"),
    [
        # tests and docs are set aside first, whatever else the file imports
        ("src/components/__tests__/Card.test.tsx", "typescript", ["react"], ("tests", "path:tests")),
        ("src/check.ts", "typescript", ["vitest", "react"], ("tests", "import:test-framework")),
        ("README.md", "markdown", [], ("docs", "path:docs")),
        # imports decide before the path does
        ("api/draft.ts", "typescript", ["@anthropic-ai/sdk", "zod"], ("ai", "import:@anthropic-ai/sdk")),
        ("src/lib/tracts.ts", "typescript", ["@duckdb/duckdb-wasm"], ("data_prep", "import:@duckdb/duckdb-wasm")),
        # two labels in one stage: the order ai, data_prep, backend, frontend, infra
        ("app/page.tsx", "typescript", ["react", "ai"], ("ai", "import:ai", ["frontend"])),
        ("dash.py", "python", ["streamlit", "pandas"], ("data_prep", "import:pandas", ["frontend"])),
        ("src/agents/scout/api/route.ts", "typescript", [], ("ai", "path:agents")),
        ("server.ts", "typescript", ["express", "vite", "@google/genai"], ("ai", "import:@google/genai", ["backend"])),
        ("search.py", "python", ["tavily"], ("ai", "import:tavily")),
        # instructions an agent runs on are ai, not docs; other markdown stays docs
        (".claude/commands/find-grants.md", "markdown", [], ("ai", "path:agent-instructions")),
        ("src/agents/scout/prompts/route.md", "markdown", [], ("ai", "path:agent-instructions")),
        ("CLAUDE.md", "markdown", [], ("docs", "path:docs")),
        (".eslintrc.cjs", "javascript", [], ("infra", "path:ci")),
        # path, when no import says anything
        ("api/health.ts", "typescript", ["zod"], ("backend", "path:server")),
        ("supabase/migrations/0001_core.sql", "sql", [], ("backend", "path:server")),
        ("src/components/Card.tsx", "typescript", [], ("frontend", "path:ui")),
        (".github/workflows/ci.yml", "yaml", [], ("infra", "path:ci")),
        ("vite.config.ts", "typescript", [], ("infra", "path:ci")),
        # file type, last
        ("explore.ipynb", "notebook", [], ("data_prep", "type:notebook")),
        ("schema.sql", "sql", [], ("backend", "type:sql")),
        ("Widget.tsx", "typescript", [], ("frontend", "type:markup")),
        ("run.sh", "shell", [], ("infra", "type:config")),
        # nothing matches
        ("src/lib/format.ts", "typescript", ["zod"], (None, None)),
        ("src/agents/scout/prompts/route.ts", "typescript", [], ("ai", "path:agents")),
    ],
)
def test_label(classifier, path, language, packages, expected):
    work, rule, *also = expected
    assert classifier.label(path, language, packages) == (work, rule, also[0] if also else [])


def test_a_file_that_was_not_read_gets_no_label(classifier):
    files = [{"path": "data/people.csv", "language": None, "loc": None, "role": "data"}]
    classify(files, [], classifier)
    assert (files[0]["work"], files[0]["rule"], files[0]["also"]) == (None, None, [])


def test_a_file_that_is_two_kinds_has_its_lines_split():
    files = [
        {"path": "dash.py", "language": "python", "loc": 100, "work": "data_prep", "also": ["frontend"]},
        {"path": "run.sh", "language": "shell", "loc": 100, "work": "infra", "also": []},
    ]
    assert work_shares(files) == {"infra": 0.5, "data_prep": 0.25, "frontend": 0.25}


def test_shared_code_takes_the_label_most_of_its_importers_have(classifier):
    def record(path):
        return {"path": path, "language": "typescript", "loc": 10}

    def imports(a, b):
        return {"type": "import", "from_file": a, "to_file": b, "to_package": None}

    files = [record(p) for p in ("src/components/A.tsx", "src/components/B.tsx", "api/x.ts", "src/lib/format.ts", "src/lib/inner.ts", "src/lib/alone.ts", "src/lib/a.test.ts")]
    edges = [
        imports("src/components/A.tsx", "src/lib/format.ts"),
        imports("src/components/B.tsx", "src/lib/format.ts"),
        imports("api/x.ts", "src/lib/format.ts"),
        imports("src/lib/format.ts", "src/lib/inner.ts"),  # reached through format.ts
        imports("src/lib/a.test.ts", "src/lib/alone.ts"),  # a test is no evidence
    ]
    classify(files, edges, classifier)
    got = {f["path"]: (f["work"], f["rule"]) for f in files}
    assert got["src/lib/format.ts"] == ("frontend", "used-by:frontend")
    assert got["src/lib/inner.ts"] == ("frontend", "used-by:frontend")
    assert got["src/lib/alone.ts"] == (None, None)


def test_shares_count_lines_and_leave_out_tests_and_docs():
    files = [
        {"path": "a.ts", "language": "typescript", "loc": 60, "work": "frontend"},
        {"path": "b.py", "language": "python", "loc": 30, "work": "ai"},
        {"path": "c.ts", "language": "typescript", "loc": 10, "work": None},
        {"path": "c.test.ts", "language": "typescript", "loc": 500, "work": "tests"},
        {"path": "README.md", "language": "markdown", "loc": 500, "work": "docs"},
        {"path": "notes.json", "language": "json", "loc": 500, "work": None},  # not code, no label: not counted
        {"path": "data.csv", "language": None, "loc": None, "work": None},
    ]
    assert work_shares(files) == {"frontend": 0.6, "ai": 0.3, "unclassified": 0.1}


def test_rules_file_rejects_a_label_that_does_not_exist(tmp_path):
    (tmp_path / "classify.yaml").write_text(
        "order: [ai, data_prep, backend, frontend, infra]\npaths:\n  - {id: path:x, label: devops, match: [x]}\n"
    )
    with pytest.raises(ValueError, match="path:x"):
        Classifier.load(tmp_path / "classify.yaml")


def test_check_flags_a_repository_that_is_mostly_unclassified(tmp_path, rules, classifier):
    root = tmp_path / "repo"
    (root / "src" / "lib").mkdir(parents=True)
    (root / "src" / "lib" / "format.ts").write_text("export const a = 1;\n" * 9)
    (root / "run.sh").write_text("echo hi\n")
    index = index_repo(root, rules, classifier)
    assert index.work == {"unclassified": 0.9, "infra": 0.1}
    write(index, tmp_path / "out")
    entry = {"name": "demo", "languages_code_lines": index.languages_code_lines, "work": index.work}
    assert _check_repo(entry, tmp_path / "out") == [
        "demo: 90% of its lines are unclassified (limit 15%); add a rule to tools/code-map/rules/classify.yaml"
    ]
    assert _check_repo(entry | {"work": {"infra": 1.0}}, tmp_path / "out") == [
        "demo: work shares do not match files.jsonl; run `make code-map`"
    ]


def test_a_product_screen_called_pipeline_is_not_data_preparation(classifier):
    files = [
        {"path": path, "language": "typescript", "loc": 10}
        for path in ("app/api/pipeline/route.ts", "src/app/dashboard/pipeline/page.tsx", "core/pipeline/clean.ts", "pipelines/load.ts")
    ]
    classify(files, [], classifier)
    got = {f["path"]: f["rule"] for f in files}
    assert got["core/pipeline/clean.ts"] == got["pipelines/load.ts"] == "path:data-pipeline"
    assert "path:data-pipeline" not in (got["app/api/pipeline/route.ts"], got["src/app/dashboard/pipeline/page.tsx"])
