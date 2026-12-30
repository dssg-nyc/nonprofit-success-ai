import pytest

from code_map.skip import is_readme_only


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        (".env", "secret"),
        (".env.local", "secret"),
        ("config/.ENV.production", "secret"),
        ("deploy/server.pem", "secret"),
        ("data/service-credentials.json", "secret"),  # a secret inside data/ is still a secret
        ("src/client_secret.py", "secret"),
        ("node_modules/react/index.js", "generated"),
        ("package-lock.json", "generated"),
        ("public/app.min.js", "generated"),
        ("data/clean.py", "data"),  # everything under data/ is listed, never read
        ("Data/volunteers.csv", "data"),
        ("exports/people.xlsx", "data"),
        ("supabase/seeds/seed.sql", "data"),
        ("Team A - chatbot/brief.docx", "data"),
        ("src/app/App.tsx", "code"),
        ("analysis/explore.ipynb", "code"),
        ("supabase/migrations/0001_core.sql", "code"),
        ("scripts/run.R", "code"),
        ("README.md", "other"),
        ("dssg_email_temp", "other"),
        (".gitignore", "other"),
    ],
)
def test_classify(rules, path, expected):
    assert rules.classify(path, 100) == expected


def test_a_very_large_source_file_counts_as_generated(rules):
    assert rules.classify("src/bundle.js", rules.max_bytes + 1) == "generated"
    assert rules.classify("src/bundle.js", rules.max_bytes) == "code"


def test_readme_only():
    assert is_readme_only([])
    assert is_readme_only(["README.md", "LICENSE", ".gitignore"])
    assert not is_readme_only(["README.md", "notes.txt"])
