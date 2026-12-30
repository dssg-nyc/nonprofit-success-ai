from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from code_map.skip import SkipRules

TOOL_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def rules() -> SkipRules:
    return SkipRules.load(TOOL_DIR / "rules" / "skip.yaml")


class FakeSource:
    """Stands in for GitHub. `trees` maps a repository to its file paths; absent = no commits."""

    def __init__(
        self,
        trees: dict[str, list[str] | None],
        private: tuple[str, ...] = (),
        manifests: dict[str, str] | None = None,
    ) -> None:
        self.trees = trees
        self.private = private
        self.manifests = manifests or {}

    def manifest(self, name: str, sha: str) -> str | None:
        return self.manifests.get(name)

    def list_repos(self) -> list[dict[str, Any]]:
        return [
            {
                "name": name,
                "html_url": f"https://github.com/example-org/{name}",
                "visibility": "private" if name in self.private else "public",
                "description": f"about {name}",
                "homepage": "",
                "default_branch": "main",
                "pushed_at": "2026-01-02T03:04:05Z",
                "archived": False,
                "is_template": False,
                "license": None,
            }
            for name in self.trees
        ]

    def languages(self, name: str) -> dict[str, int]:
        return {"TypeScript": 900, "CSS": 100}

    def head(self, name: str, branch: str) -> str | None:
        return None if self.trees[name] is None else "a" * 40

    def tree(self, name: str, sha: str) -> tuple[list[dict[str, Any]], bool]:
        return [{"path": path, "size": 100} for path in self.trees[name] or []], False


@pytest.fixture
def source() -> FakeSource:
    return FakeSource(
        {
            "zeta-app": ["src/main.ts", "README.md", "data/people.csv", ".env"],
            "Alpha-notes": ["README.md", "LICENSE"],
            "empty": None,
            "docs-only": ["README.md", "brief.docx", "notes.txt"],
        },
        private=("empty",),
    )


@pytest.fixture
def repos_yaml() -> dict[str, Any]:
    return {"zeta-app": {"status": "active", "kind": "service", "partner": "A Partner"}}
