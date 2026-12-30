"""Phase 2: files, symbols and edges for one checkout. No model, and no data file is opened.

Parsers hand back names as written; this module resolves them against the repository:
an import to the file it names (or the outside package), a call to the definition it
reaches. Everything is held in memory; a repository is small enough that no database is needed.
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path, PurePosixPath
from typing import Any

from code_map import parse_other, parse_python, parse_ts
from code_map.checkout import list_files
from code_map.leak import scan_text
from code_map.model import Parsed, Sym, count_loc
from code_map.classify import Classifier, classify, work_shares
from code_map.skip import CODE_EXTENSIONS, SkipRules

FILE_NAMES = ("files.jsonl", "symbols.jsonl", "edges.jsonl")
_GRAMMARS = {"ts": "typescript", "mts": "typescript", "cts": "typescript", "tsx": "tsx"}
_JS_FAMILY = ("typescript", "javascript")
_PY_FAMILY = ("python", "notebook")
# Text that is not code: listed with a line count so Phase 3 can tell docs and config apart.
_TEXT = {"md": "markdown", "mdx": "markdown", "rst": "text", "txt": "text", "json": "json", "yml": "yaml",
         "yaml": "yaml", "toml": "toml"}  # fmt: skip
_TEXT_NAMES = {"dockerfile": "docker", "makefile": "make"}
_JS_SUFFIXES = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".d.ts", ".json", ".css")
_NODE_BUILTINS = frozenset(
    "assert async_hooks buffer child_process cluster crypto dgram dns events fs http http2 https inspector "
    "module net os path perf_hooks process punycode querystring readline repl stream string_decoder timers tls "
    "tty url util v8 vm worker_threads zlib".split()
)
_HTTP_VERBS = ("GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS")
MAX_AMBIGUOUS = 5


@dataclass
class RepoIndex:
    files: list[dict[str, Any]] = field(default_factory=list)
    symbols: list[dict[str, Any]] = field(default_factory=list)
    edges: list[dict[str, Any]] = field(default_factory=list)
    languages_code_lines: dict[str, float] = field(default_factory=dict)
    work: dict[str, float] = field(default_factory=dict)
    notes: list[str] = field(default_factory=list)


def _ext(path: str) -> str:
    name = PurePosixPath(path).name.lower()
    return name.rsplit(".", 1)[1] if "." in name.lstrip(".") else ""


def _parse(path: str, raw: bytes) -> Parsed:
    ext = _ext(path)
    language = CODE_EXTENSIONS[ext]
    if language == "notebook":
        return parse_other.parse_notebook(raw)
    text = raw.decode("utf-8", errors="replace")
    if language == "python":
        parsed = parse_python.parse(raw)
    elif language in _JS_FAMILY:
        parsed = parse_ts.parse(raw, _GRAMMARS.get(ext, "javascript"))
    elif language == "sql":
        return parse_other.parse_sql(text)
    elif language == "r":
        return parse_other.parse_r(text)
    else:  # html, css, shell: file level only
        parsed = Parsed()
    parsed.loc = count_loc(text)
    return parsed


def _norm(path: str) -> str | None:
    """Collapse `.` and `..`; None when the path climbs out of the repository."""
    parts: list[str] = []
    for part in path.split("/"):
        if part in ("", "."):
            continue
        if part == "..":
            if not parts:
                return None
            parts.pop()
        else:
            parts.append(part)
    return "/".join(parts)


def _ancestors(path: str) -> list[str]:
    """The file's directory, then each parent up to the repository root ('')."""
    parts = path.split("/")[:-1]
    return ["/".join(parts[:end]) for end in range(len(parts), -1, -1)]


def _join(directory: str, rest: str) -> str:
    return f"{directory}/{rest}" if directory else rest


class _Resolver:
    def __init__(self, known: set[str]) -> None:
        self.known = known

    def python(self, from_file: str, module: str) -> str | None:
        dots = len(module) - len(module.lstrip("."))
        rest = module[dots:].replace(".", "/")
        if dots:
            base = from_file.split("/")[:-1]
            base = base[: len(base) - (dots - 1)] if dots > 1 else base
            roots = ["/".join(base)] if dots - 1 <= len(from_file.split("/")) - 1 else []
        else:
            roots = _ancestors(from_file)
            roots += [_join(root, "src") for root in roots]
        for root in roots:
            base_path = _join(root, rest) if rest else root
            for candidate in (f"{base_path}.py", f"{base_path}/__init__.py"):
                if candidate in self.known:
                    return candidate
        return None

    def _js_file(self, base: str | None) -> str | None:
        if base is None:
            return None
        if base in self.known:
            return base
        stems = [base]
        swapped = re.sub(r"\.(js|jsx|mjs|cjs)$", "", base)  # `./x.js` written for a `./x.ts` file
        if swapped != base:
            stems.append(swapped)
        for stem in stems:
            for suffix in _JS_SUFFIXES:
                if stem + suffix in self.known:
                    return stem + suffix
            for suffix in _JS_SUFFIXES[:6]:
                if f"{stem}/index{suffix}" in self.known:
                    return f"{stem}/index{suffix}"
        return None

    def js(self, from_file: str, module: str) -> tuple[str | None, str | None]:
        """(file in the repository, outside package). Both None when it is neither."""
        if module.startswith("."):
            directory = "/".join(from_file.split("/")[:-1])
            return self._js_file(_norm(_join(directory, module))), None
        if module.startswith(("@/", "~/")):  # the usual alias for the project's src/ or root
            for root in _ancestors(from_file):
                for base in (_join(root, "src/" + module[2:]), _join(root, module[2:])):
                    found = self._js_file(_norm(base))
                    if found:
                        return found, None
            return None, None
        if module.startswith("/") or ":" in module and not module.startswith(("node:", "npm:")):
            return None, None
        module = module.removeprefix("npm:")
        parts = module.split("/")
        package = "/".join(parts[:2]) if module.startswith("@") and len(parts) > 1 else parts[0]
        if module.startswith("node:") or package in _NODE_BUILTINS or not re.fullmatch(r"[@\w./-]+", package):
            return None, None
        return None, package


def _scrub(value: str | None) -> str | None:
    """None when the text trips the leak test: a doc line or heading can quote an address or a key."""
    return None if value and scan_text(value) else value


def _key(record: dict[str, Any], fields: tuple[str, ...]) -> tuple:
    return tuple(("" if record.get(name) is None else record[name]) for name in fields)


def _conventional_routes(index: dict[str, Parsed], known: set[str]) -> dict[str, list[Sym]]:
    """Routes a framework derives from where a file sits. Decorator routes come from the parser."""
    routes: dict[str, list[Sym]] = defaultdict(list)
    next_roots = sorted({"/".join(p.split("/")[:-1]) for p in known if re.search(r"(^|/)next\.config\.\w+$", p)})
    js = r"\.(?:ts|tsx|js|jsx|mjs)$"

    def url(parts: list[str]) -> str:
        parts = [part for part in parts if not (part.startswith("(") and part.endswith(")"))]
        if parts and parts[-1] == "index":
            parts = parts[:-1]
        return "/" + "/".join(parts)

    streamlit_roots = {"/".join(p.split("/")[:-2]) for p in known if p.split("/")[-2:-1] == [".streamlit"]}

    for path in sorted(index):
        parts = path.split("/")
        stem = re.sub(js, "", parts[-1])
        # A Streamlit app with no pages/ directory is one page, served from its entry file.
        if parts[-1] in ("app.py", "streamlit_app.py") and "/".join(parts[:-1]) in streamlit_roots:
            routes[path].append(Sym("/", "route", None, "streamlit app", None, None, None))
        hidden = any(part.startswith("_") or part == "__tests__" for part in parts) or ".test." in path or path.endswith(".d.ts")
        if parts[0] == "api" and "" not in next_roots and re.search(r"\.(?:ts|js|mjs)$", path) and not hidden:
            routes[path].append(Sym(url([*parts[:-1], stem]), "route", None, None, None, None, None))
        for root in next_roots:
            prefix = root.split("/") if root else []
            if parts[: len(prefix)] != prefix or not re.search(js, path):
                continue
            rest = parts[len(prefix) :]
            rest = rest[1:] if rest[:1] == ["src"] else rest
            if rest[:1] == ["app"] and stem == "route":
                verbs = sorted(s.name for s in index[path].symbols if s.exported and s.name in _HTTP_VERBS)
                routes[path].append(Sym(url(rest[1:-1]), "route", None, ", ".join(verbs) or None, None, None, None))
            elif rest[:1] == ["app"] and stem == "page":
                routes[path].append(Sym(url(rest[1:-1]), "route", None, "page", None, None, None))
            elif rest[:1] == ["pages"] and not hidden:
                kind = None if rest[1:2] == ["api"] else "page"
                routes[path].append(Sym(url([*rest[1:-1], stem]), "route", None, kind, None, None, None))
        if path.endswith(".py") and parts[-2:-1] == ["pages"]:
            if any(imp.module.split(".")[0] == "streamlit" for imp in index[path].imports):
                routes[path].append(Sym("/" + stem.removesuffix(".py"), "route", None, "streamlit page", None, None, None))
    return routes


def index_repo(root: Path, rules: SkipRules, classifier: Classifier | None = None) -> RepoIndex:
    out = RepoIndex()
    listing = [(path, size, rules.classify(path, size)) for path, size in list_files(root)]
    listing = [(p, s, c) for p, s, c in listing if c not in ("secret", "generated") and not p.startswith(".git/")]
    known = {path for path, _, _ in listing}
    resolver = _Resolver(known)

    parsed: dict[str, Parsed] = {}
    language_of: dict[str, str] = {}
    for path, size, label in listing:
        ext = _ext(path)
        record: dict[str, Any] = {"path": path, "language": None, "loc": None, "role": None}
        if label == "data":
            record |= {"role": "data", "format": ext or None}
        elif label == "code":
            record["language"] = language_of[path] = CODE_EXTENSIONS[ext]
            try:
                parsed[path] = _parse(path, (root / path).read_bytes())
            except (OSError, RecursionError, ValueError) as err:
                out.notes.append(f"{path}: not parsed ({type(err).__name__})")
                parsed[path] = Parsed()
            record["loc"] = parsed[path].loc
            if "kernel" in parsed[path].extra:
                record["kernel"] = parsed[path].extra["kernel"]
        else:
            language = _TEXT.get(ext) or _TEXT_NAMES.get(PurePosixPath(path).name.lower())
            if language and size <= rules.max_bytes:
                record["language"] = language
                record["loc"] = count_loc((root / path).read_text(encoding="utf-8", errors="replace"))
        out.files.append(record)

    for path, symbols in _conventional_routes(parsed, known).items():
        parsed[path].symbols.extend(symbols)

    # Imports: an edge per target, and what each local name is bound to.
    edges: set[tuple] = set()
    bindings: dict[str, dict[str, tuple[str | None, str | None]]] = defaultdict(dict)
    reexports: dict[str, list[str]] = defaultdict(list)
    for path, result in parsed.items():
        family = language_of[path]
        for imp in result.imports:
            package: str | None = None
            if family in _PY_FAMILY and result.extra.get("kernel", "python") == "python":
                target = resolver.python(path, imp.module)
                if target is None and not imp.module.startswith("."):
                    top = imp.module.split(".")[0]
                    package = None if top in sys.stdlib_module_names else top
            elif family in _JS_FAMILY:
                target, package = resolver.js(path, imp.module)
            else:  # R
                target, package = None, imp.module
            for imported, local in imp.names:
                bound: tuple[str | None, str | None] = (target, imported)
                if family in _PY_FAMILY and target and imported:
                    submodule = resolver.python(path, f"{imp.module.rstrip('.')}.{imported}" if imp.module.strip(".") else f"{imp.module}{imported}")
                    if submodule:  # `from package import module`
                        bound = (submodule, None)
                        edges.add(("import", path, "", submodule, "", "", ""))
                bindings[path][local] = bound
            if target:
                if not (imp.names and all(bindings[path][local][0] != target for _, local in imp.names)):
                    edges.add(("import", path, "", target, "", "", ""))
                if not imp.names:
                    reexports[path].append(target)
            elif package:
                edges.add(("import", path, "", "", "", package, ""))

    # Calls.
    by_file = {path: {symbol.name: symbol for symbol in result.symbols} for path, result in parsed.items()}
    by_name: dict[tuple[str, str], list[str]] = defaultdict(list)
    for path, symbols in by_file.items():
        family = "py" if language_of[path] in _PY_FAMILY else "js"
        for symbol in symbols.values():
            if symbol.kind in ("function", "class"):
                by_name[(family, symbol.name)].append(path)

    def find(target: str | None, name: str | None, depth: int = 0) -> tuple[str, str] | None:
        """`name` as defined in `target`, following re-exports a few files deep."""
        if target is None or name is None or target not in by_file:
            return None
        if name == "default":
            name = str(parsed[target].extra.get("default", "default"))
        if name in by_file[target]:
            return target, name
        for following in reexports[target] if depth < 3 else []:
            found = find(following, name, depth + 1)
            if found:
                return found
        return None

    for path, result in parsed.items():
        family = "py" if language_of[path] in _PY_FAMILY else "js"
        local, bound = by_file[path], bindings[path]
        for call in result.calls:
            hits: list[tuple[str, str]] = []
            resolution = "exact"
            if call.qualifier is None:
                if call.name in local and local[call.name].kind not in ("route", "section", "table"):
                    hits = [(path, call.name)]
                elif call.name in bound:
                    found = find(*bound[call.name])
                    hits = [found] if found else []
                else:
                    candidates = sorted(by_name.get((family, call.name), []))
                    if len(candidates) > 1:
                        resolution = "ambiguous"
                    hits = [(candidate, call.name) for candidate in candidates] if len(candidates) <= MAX_AMBIGUOUS else []
            elif call.qualifier in ("self", "cls", "this"):
                owner = (call.from_symbol or "").split(".")[0]
                hits = [(path, f"{owner}.{call.name}")] if f"{owner}.{call.name}" in local else []
            elif call.qualifier in bound:
                target, imported = bound[call.qualifier]
                found = find(target, call.name) if imported is None else None
                if found is None and imported is not None:
                    owner_symbol = find(target, imported)
                    found = find(owner_symbol[0], f"{owner_symbol[1]}.{call.name}") if owner_symbol else None
                hits = [found] if found else []
            elif f"{call.qualifier}.{call.name}" in local:
                hits = [(path, f"{call.qualifier}.{call.name}")]
            for to_file, to_symbol in hits:
                if (to_file, to_symbol) != (path, call.from_symbol):
                    edges.add(("call", path, call.from_symbol or "", to_file, to_symbol, "", resolution))

    # Records, scrubbed and sorted.
    scrubbed = 0
    for path in sorted(parsed):
        cells = parsed[path].extra.get("cells", {})
        for symbol in parsed[path].symbols:
            name = _scrub(symbol.name)
            record = {
                "file": path,
                "name": name or "[removed]",
                "kind": symbol.kind,
                "exported": symbol.exported,
                "signature": _scrub(symbol.signature),
                "doc": _scrub(symbol.doc),
                "start_line": symbol.start_line,
                "end_line": symbol.end_line,
            }
            scrubbed += (name != symbol.name) + (record["signature"] != symbol.signature) + (record["doc"] != symbol.doc)
            if id(symbol) in cells:
                cell, level = cells[id(symbol)]
                record["cell"] = cell
                if level:
                    record["level"] = level
            out.symbols.append(record)
    if scrubbed:
        out.notes.append(f"{scrubbed} name, signature or doc value(s) removed by the leak test")

    for kind, from_file, from_symbol, to_file, to_symbol, package, resolution in edges:
        if kind == "import":
            out.edges.append({"type": "import", "from_file": from_file, "to_file": to_file or None, "to_package": package or None})
        else:
            out.edges.append(
                {"type": "call", "from_file": from_file, "from_symbol": from_symbol or None, "to_file": to_file,
                 "to_symbol": to_symbol, "resolution": resolution}
            )  # fmt: skip

    out.files.sort(key=lambda r: r["path"])
    out.symbols.sort(key=lambda r: (r["file"], r.get("cell") or 0, r["start_line"] or 0, r["name"], r["kind"]))
    out.edges.sort(key=lambda r: _key(r, ("type", "from_file", "from_symbol", "to_file", "to_symbol", "to_package")))
    out.languages_code_lines = code_line_shares(out.files)
    if classifier is not None:
        classify(out.files, out.edges, classifier)
        out.work = work_shares(out.files)
    return out


def code_line_shares(files: list[dict[str, Any]]) -> dict[str, float]:
    """Share of code lines per language, largest first. Notebook lines are code cells only."""
    lines: dict[str, int] = defaultdict(int)
    for record in files:
        if record.get("language") in set(CODE_EXTENSIONS.values()) and record.get("loc"):
            lines[record["language"]] += record["loc"]
    total = sum(lines.values())
    shares = {language: round(count / total, 3) for language, count in lines.items()} if total else {}
    return dict(sorted(((k, v) for k, v in shares.items() if v > 0), key=lambda item: (-item[1], item[0])))


def dumps_jsonl(records: list[dict[str, Any]]) -> str:
    return "".join(json.dumps(record, ensure_ascii=False) + "\n" for record in records)


def loads_jsonl(text: str) -> list[dict[str, Any]]:
    return [json.loads(line) for line in text.splitlines() if line]


def write(index: RepoIndex, directory: Path) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    for name, records in zip(FILE_NAMES, (index.files, index.symbols, index.edges), strict=True):
        (directory / name).write_text(dumps_jsonl(records), encoding="utf-8")
