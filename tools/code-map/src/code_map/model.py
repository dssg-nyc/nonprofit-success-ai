"""What a parser hands back for one file. Resolving it against the rest of the repository
is the indexer's job (index.py); a parser knows nothing but the text in front of it.

The split, and the Python symbol walk, follow librarian's code-map parser
(github.com/ramseywise/librarian, src/librarian/tools/codemap/parser.py, MIT licence).
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

DOC_MAX = 200
SIGNATURE_MAX = 300


@dataclass
class Sym:
    name: str
    kind: str  # function | class | method | type | interface | enum | const | section | route | table
    exported: bool | None
    signature: str | None
    doc: str | None
    start_line: int | None
    end_line: int | None


@dataclass
class Imp:
    module: str  # as written: 'os.path', '.manifest', '@/lib/api', 'react'
    # (name imported from the module, name it is bound to here). The imported name is None
    # when the binding is the module itself (`import x`, `import * as x`).
    names: list[tuple[str | None, str]] = field(default_factory=list)


@dataclass
class Call:
    from_symbol: str | None  # the enclosing symbol, None at module level
    qualifier: str | None  # 'self', 'this' or the object's name for `obj.name()`
    name: str


@dataclass
class Parsed:
    symbols: list[Sym] = field(default_factory=list)
    imports: list[Imp] = field(default_factory=list)
    calls: list[Call] = field(default_factory=list)
    loc: int | None = None
    extra: dict[str, object] = field(default_factory=dict)


def squash(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def first_line(text: str | None) -> str | None:
    """The first non-empty line of a doc comment, at most DOC_MAX characters."""
    for line in (text or "").splitlines():
        line = line.strip().strip("*").strip()
        if line and not line.startswith("@"):
            return line[:DOC_MAX]
    return None


def count_loc(text: str) -> int:
    return sum(1 for line in text.splitlines() if line.strip())
