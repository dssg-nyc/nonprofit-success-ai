"""The leak test: nothing under code-map/ may carry an email address or a key.

A backstop, not the control. The control is rules/skip.yaml, which stops those files being
read at all. gitleaks also scans every commit in CI; this catches the plain cases earlier
and catches email addresses, which gitleaks does not look for.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

# An asset name such as logo@2x.png has the shape of an address and is not one.
_NOT_A_TLD = frozenset({"png", "jpg", "jpeg", "gif", "svg", "webp", "ico", "avif"})
_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.([A-Za-z]{2,})\b")

_KEYS: dict[str, re.Pattern[str]] = {
    "private key block": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "AWS access key id": re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b"),
    "GitHub token": re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})"),
    "API key (sk- prefix)": re.compile(r"\bsk-[A-Za-z0-9_-]{20,}"),
    "Google API key": re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
    "Slack token": re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}"),
    "JSON web token": re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}"),
    "connection string with a password": re.compile(r"\b[a-z][a-z0-9+]*://[^\s/:@]+:[^\s/@]+@[^\s/]+"),
}


@dataclass(frozen=True)
class Finding:
    file: str
    line: int
    what: str


def scan_text(text: str, file: str = "") -> list[Finding]:
    findings = []
    for number, line in enumerate(text.splitlines(), start=1):
        for match in _EMAIL.finditer(line):
            if match.group(1).lower() not in _NOT_A_TLD:
                findings.append(Finding(file, number, "email address"))
        for what, pattern in _KEYS.items():
            if pattern.search(line):
                findings.append(Finding(file, number, what))
    return findings


def scan_dir(root: Path) -> list[Finding]:
    """Scan every file under `root`. Findings never include the matched text."""
    findings: list[Finding] = []
    for path in sorted(p for p in root.rglob("*") if p.is_file()):
        text = path.read_text(encoding="utf-8", errors="replace")
        findings.extend(scan_text(text, str(path.relative_to(root))))
    return findings
