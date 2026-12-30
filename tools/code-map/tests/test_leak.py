import pytest

from code_map.leak import scan_text

# Built at run time so no key-shaped string sits in this file for a secret scanner to find.
SAMPLES = {
    "email address": "contact someone@" + "example.org today",
    "private key block": "-----BEGIN RSA " + "PRIVATE KEY-----",
    "AWS access key id": "AKIA" + "ABCDEFGHIJKLMNOP",
    "GitHub token": "ghp_" + "a1B2" * 9,
    "API key (sk- prefix)": "sk-" + "a1B2c3D4" * 4,
    "Google API key": "AIza" + "a1B2c" * 7,
    "Slack token": "xoxb-" + "1234567890-abcdef",
    "JSON web token": ".".join(["eyJ" + "a1B2c3D4e5F6", "eyJ" + "a1B2c3D4e5F6", "a1B2c3D4"]),
    "connection string with a password": "postgres://app:" + "hunter2@db.internal:5432/app",
}


@pytest.mark.parametrize("what", sorted(SAMPLES))
def test_finds(what):
    assert what in {finding.what for finding in scan_text(SAMPLES[what])}


@pytest.mark.parametrize(
    "line",
    [
        '"path": "public/logo@2x.png"',
        '"url": "https://github.com/example-org/repo"',
        '"import": "@supabase/supabase-js"',
        '"indexed_commit": "0123456789abcdef0123456789abcdef01234567"',
        "postgres://localhost:5432/app",
    ],
)
def test_leaves_alone(line):
    assert scan_text(line) == []


def test_a_finding_reports_the_place_not_the_text():
    finding = scan_text("ok\n" + SAMPLES["email address"], "files.jsonl")[0]
    assert (finding.file, finding.line, finding.what) == ("files.jsonl", 2, "email address")
