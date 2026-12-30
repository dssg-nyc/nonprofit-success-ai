"""Notebooks, SQL and R. File-level readers: no grammar beyond Python's for notebook code."""

from __future__ import annotations

import json
import re

from code_map import parse_python
from code_map.model import Imp, Parsed, Sym, count_loc

_HEADING = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
_R_LIBRARY = re.compile(r"\b(?:library|require|requireNamespace)\(\s*[\"']?([A-Za-z][A-Za-z0-9._]*)")
_R_NAMESPACE = re.compile(r"\b([A-Za-z][A-Za-z0-9._]*):::?[A-Za-z_.]")
_SQL_COMMENT = re.compile(r"--[^\n]*|/\*.*?\*/", re.S)
_SQL_TABLE = re.compile(
    r"\bcreate\s+(?:(?:global\s+|local\s+)?(?:temp|temporary)\s+|unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?"
    r"((?:[\w\"`\[\]]+\.)?[\w\"`\[\]]+)",
    re.I,
)
SECTION_MAX = 120


def _source(cell: dict) -> str:
    source = cell.get("source", "")
    return "".join(source) if isinstance(source, list) else str(source)


def parse_r(text: str) -> Parsed:
    code = "\n".join(line.split("#", 1)[0] for line in text.splitlines())
    packages = sorted(set(_R_LIBRARY.findall(code)) | set(_R_NAMESPACE.findall(code)))
    return Parsed(imports=[Imp(package) for package in packages], loc=count_loc(text))


def parse_sql(text: str) -> Parsed:
    # Comments are blanked, not removed, so line numbers still point at the file.
    code = _SQL_COMMENT.sub(lambda match: re.sub(r"[^\n]", " ", match.group()), text)
    out = Parsed(loc=count_loc(text))
    for match in _SQL_TABLE.finditer(code):
        name = re.sub(r"[\"`\[\]]", "", match.group(1))
        line = code.count("\n", 0, match.start()) + 1
        out.symbols.append(Sym(name, "table", None, None, None, line, None))
    return out


def parse_notebook(raw: bytes) -> Parsed:
    """Code cells and the headings of text cells. Outputs are dropped before anything is parsed.

    Line numbers count through the code cells joined one after another, which is the
    notebook's code with everything else left out. `cell` (1-based, counting every cell)
    is where to look in the notebook itself.
    """
    out = Parsed(loc=0)
    try:
        notebook = json.loads(raw)
    except ValueError:
        return out
    if not isinstance(notebook, dict):
        return out
    metadata = notebook.get("metadata") or {}
    kernel = str(
        (metadata.get("language_info") or {}).get("name") or (metadata.get("kernelspec") or {}).get("language") or "python"
    ).lower()
    if (metadata.get("kernelspec") or {}).get("name") == "ir":
        kernel = "r"
    out.extra["kernel"] = kernel
    cells = [
        (number, cell.get("cell_type"), _source(cell))  # the only two keys of a cell that are read
        for number, cell in enumerate(notebook.get("cells") or [], start=1)
        if isinstance(cell, dict)
    ]
    del notebook

    offset = 0
    for number, cell_type, text in cells:
        if cell_type == "markdown":
            fenced = False
            for line in text.splitlines():
                if line.lstrip().startswith("```"):
                    fenced = not fenced
                match = None if fenced else _HEADING.match(line)
                if match:
                    section = Sym(match.group(2)[:SECTION_MAX], "section", None, None, None, None, None)
                    out.extra.setdefault("cells", {})[id(section)] = (number, len(match.group(1)))
                    out.symbols.append(section)
        elif cell_type == "code":
            # Magics and shell lines are not Python; blank them and keep the line numbering.
            lines = ["" if line.lstrip().startswith(("%", "!")) else line for line in text.splitlines()]
            code = "\n".join(lines)
            out.loc += count_loc(code)
            if kernel == "python":
                parsed = parse_python.parse(code.encode("utf-8"))
                for symbol in parsed.symbols:
                    symbol.start_line = (symbol.start_line or 0) + offset
                    symbol.end_line = (symbol.end_line or 0) + offset
                    out.extra.setdefault("cells", {})[id(symbol)] = (number, None)
                out.symbols.extend(parsed.symbols)
                out.imports.extend(parsed.imports)
                out.calls.extend(parsed.calls)
            elif kernel == "r":
                out.imports.extend(parse_r(code).imports)
            offset += len(lines)
    return out
