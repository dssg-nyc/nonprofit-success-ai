"""Python: symbols, imports, calls, and routes declared by decorator."""

from __future__ import annotations

import ast

import tree_sitter_python
from tree_sitter import Language, Node, Parser

from code_map.model import SIGNATURE_MAX, Call, Imp, Parsed, Sym, first_line, squash

_PARSER = Parser(Language(tree_sitter_python.language()))
# `@app.get("/x")` (FastAPI, Starlette) and `@app.route("/x")` (Flask). A router's prefix is
# not resolved, so the path is the one written at the decorator.
_ROUTE_METHODS = {"get", "post", "put", "patch", "delete", "head", "options", "websocket", "route"}


def _text(node: Node | None, source: bytes) -> str:
    return source[node.start_byte : node.end_byte].decode("utf-8", errors="replace") if node else ""


def _literal(node: Node | None, source: bytes) -> str | None:
    """The value of a plain string literal, or None (f-strings, names, anything else)."""
    if node is None or node.type != "string":
        return None
    try:
        value = ast.literal_eval(_text(node, source))
    except (ValueError, SyntaxError):
        return None
    return value if isinstance(value, str) else None


def _param(node: Node, source: bytes) -> str:
    """One parameter without its default value: a default can be a literal key or address."""
    if node.type == "default_parameter":
        return _text(node.child_by_field_name("name"), source)
    if node.type == "typed_default_parameter":
        name = _text(node.child_by_field_name("name"), source)
        return f"{name}: {_text(node.child_by_field_name('type'), source)}"
    return _text(node, source)


def _signature(node: Node, name: str, source: bytes) -> str:
    if node.type == "class_definition":
        bases = _text(node.child_by_field_name("superclasses"), source)
        return squash(f"class {name}{bases}")[:SIGNATURE_MAX]
    params = node.child_by_field_name("parameters")
    rendered = ", ".join(_param(child, source) for child in params.children if child.type not in "(),") if params else ""
    returns = node.child_by_field_name("return_type")
    tail = f" -> {_text(returns, source)}" if returns else ""
    return squash(f"{name}({rendered}){tail}")[:SIGNATURE_MAX]


def _doc(node: Node, source: bytes) -> str | None:
    body = node.child_by_field_name("body")
    first = body.named_children[0] if body and body.named_children else None
    if first is None or first.type != "expression_statement" or not first.named_children:
        return None
    return first_line(_literal(first.named_children[0], source))


def _import(node: Node, source: bytes, out: Parsed) -> None:
    if node.type == "import_statement":
        for child in node.named_children:
            if child.type == "dotted_name":
                module = _text(child, source)
                out.imports.append(Imp(module, [(None, module.split(".")[0])]))
            elif child.type == "aliased_import":
                module = _text(child.child_by_field_name("name"), source)
                out.imports.append(Imp(module, [(None, _text(child.child_by_field_name("alias"), source))]))
        return
    module_node = node.child_by_field_name("module_name")
    imp = Imp(_text(module_node, source))
    for child in node.named_children:
        if child == module_node:
            continue
        if child.type == "dotted_name":
            name = _text(child, source)
            imp.names.append((name, name))
        elif child.type == "aliased_import":
            imp.names.append(
                (_text(child.child_by_field_name("name"), source), _text(child.child_by_field_name("alias"), source))
            )
    out.imports.append(imp)


def _walk(root: Node | None, source: bytes, out: Parsed, from_symbol: str | None) -> None:
    """Calls and nested imports under `root`. Nested functions add no symbols of their own."""
    stack = [root] if root else []
    while stack:
        node = stack.pop()
        if node.type in ("import_statement", "import_from_statement"):
            _import(node, source, out)
            continue
        if node.type == "call":
            function = node.child_by_field_name("function")
            if function is not None and function.type == "identifier":
                out.calls.append(Call(from_symbol, None, _text(function, source)))
            elif function is not None and function.type == "attribute":
                target = function.child_by_field_name("object")
                if target is not None and target.type == "identifier":
                    name = _text(function.child_by_field_name("attribute"), source)
                    out.calls.append(Call(from_symbol, _text(target, source), name))
        stack.extend(reversed(node.children))


def _routes(decorators: list[Node], function: str, node: Node, source: bytes, out: Parsed) -> None:
    for decorator in decorators:
        call = decorator.named_children[0] if decorator.named_children else None
        if call is None or call.type != "call":
            continue
        target = call.child_by_field_name("function")
        if target is None or target.type != "attribute":
            continue
        method = _text(target.child_by_field_name("attribute"), source)
        arguments = call.child_by_field_name("arguments")
        path = _literal(arguments.named_children[0], source) if arguments and arguments.named_children else None
        if method not in _ROUTE_METHODS or path is None or not (path == "" or path.startswith("/")):
            continue
        verb = "ANY" if method == "route" else method.upper()
        out.symbols.append(
            Sym(f"{verb} {path or '/'}", "route", None, function, None, node.start_point[0] + 1, node.end_point[0] + 1)
        )


def _block(block: Node, source: bytes, out: Parsed, cls: str | None) -> None:
    for child in block.named_children:
        decorators: list[Node] = []
        node = child
        if child.type == "decorated_definition":
            decorators = [c for c in child.named_children if c.type == "decorator"]
            node = child.child_by_field_name("definition") or child
        if node.type not in ("function_definition", "class_definition"):
            _walk(child, source, out, cls)
            continue
        name = _text(node.child_by_field_name("name"), source)
        full = f"{cls}.{name}" if cls else name
        is_class = node.type == "class_definition"
        kind = "class" if is_class else ("method" if cls else "function")
        out.symbols.append(
            Sym(full, kind, not name.startswith("_"), _signature(node, name, source), _doc(node, source),
                child.start_point[0] + 1, child.end_point[0] + 1)
        )  # fmt: skip
        body = node.child_by_field_name("body")
        if is_class:
            if body is not None and cls is None:
                _block(body, source, out, name)
            else:
                _walk(body, source, out, full)
        else:
            _routes(decorators, full, child, source, out)
            _walk(body, source, out, full)


def parse(source: bytes) -> Parsed:
    out = Parsed()
    _block(_PARSER.parse(source).root_node, source, out, None)
    return out
