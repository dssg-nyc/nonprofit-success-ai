"""Which files the code map never reads, and which count as code.

The rules live in rules/skip.yaml. Phase 1 uses them on file listings only (no file is
opened in Phase 1); Phase 2 uses the same function before opening anything.
"""

from __future__ import annotations

from dataclasses import dataclass
from fnmatch import fnmatchcase
from pathlib import Path, PurePosixPath

import yaml

# Extension -> language, for the files the indexer parses or lists as code.
CODE_EXTENSIONS: dict[str, str] = {
    "py": "python",
    "ts": "typescript",
    "tsx": "typescript",
    "js": "javascript",
    "jsx": "javascript",
    "mjs": "javascript",
    "cjs": "javascript",
    "ipynb": "notebook",
    "sql": "sql",
    "r": "r",
    "rmd": "r",
    "html": "html",
    "htm": "html",
    "css": "css",
    "scss": "css",
    "sh": "shell",
}

# Files that do not stop a repository from being "README only".
_README_ONLY_NAMES = ("readme*", "license*", "licence*", ".gitignore", ".gitattributes")


@dataclass(frozen=True)
class SkipRules:
    secret_names: tuple[str, ...]
    generated_dirs: frozenset[str]
    generated_names: tuple[str, ...]
    max_bytes: int
    data_dirs: frozenset[str]
    data_extensions: frozenset[str]

    @classmethod
    def load(cls, path: Path) -> SkipRules:
        raw = yaml.safe_load(path.read_text(encoding="utf-8"))
        return cls(
            secret_names=tuple(raw["secrets"]["names"]),
            generated_dirs=frozenset(raw["generated"]["dirs"]),
            generated_names=tuple(raw["generated"]["names"]),
            max_bytes=int(raw["generated"]["max_bytes"]),
            data_dirs=frozenset(raw["data"]["dirs"]),
            data_extensions=frozenset(e.lower() for e in raw["data"]["extensions"]),
        )

    def classify(self, path: str, size: int | None = None) -> str:
        """'secret', 'generated', 'data', 'code' or 'other' for a repository-relative path.

        Secrets win over everything, so a key file inside data/ is still never listed.
        Matching is on lower-cased names: `.ENV` and `Data/` are caught too.
        """
        pure = PurePosixPath(path)
        name = pure.name.lower()
        dirs = [part.lower() for part in pure.parts[:-1]]
        ext = name.rsplit(".", 1)[1] if "." in name.lstrip(".") else ""

        if any(fnmatchcase(name, pattern) for pattern in self.secret_names):
            return "secret"
        if any(d in self.generated_dirs for d in dirs):
            return "generated"
        if any(fnmatchcase(name, pattern) for pattern in self.generated_names):
            return "generated"
        if any(d in self.data_dirs for d in dirs) or ext in self.data_extensions:
            return "data"
        if ext in CODE_EXTENSIONS:
            # A notebook is large because it stores its outputs, which are never read; the
            # size limit is for bundles and other machine-written source.
            if ext != "ipynb" and size is not None and size > self.max_bytes:
                return "generated"
            return "code"
        return "other"


def is_readme_only(other_paths: list[str]) -> bool:
    """True when every remaining file is a README, a licence or a git housekeeping file."""
    return all(
        any(fnmatchcase(PurePosixPath(p).name.lower(), pattern) for pattern in _README_ONLY_NAMES)
        for p in other_paths
    )
