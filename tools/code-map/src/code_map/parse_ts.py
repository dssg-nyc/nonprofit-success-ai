"""TypeScript, TSX and JavaScript: symbols with their export state, imports, calls.

Beyond functions and classes this records interfaces, type aliases, enums, functions
assigned to a const, and exported constants. A React component used as `<Name />` counts
as a call to `Name`.
"""

from __future__ import annotations

import re

import tree_sitter_javascript
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser

from code_map.model import SIGNATURE_MAX, Call, Imp, Parsed, Sym, first_line, squash

_PARSERS = {
    "typescript": Parser(Language(tree_sitter_typescript.language_typescript())),
    "tsx": Parser(Language(tree_sitter_typescript.language_tsx())),
    "javascript": Parser(Language(tree_sitter_javascript.language())),
}
_FUNCTIONS = ("arrow_function", "function_expression", "function", "generator_function")
_TYPE_KINDS = {"interface_declaration": "interface", "type_alias_declaration": "type", "enum_declaration": "enum"}


def _text(node: Node | None, source: bytes) -> str:
    return source[node.start_byte : node.end_byte].decode("utf-8", errors="replace") if node else ""


def _string(node: Node | None, source: bytes) -> str | None:
    if node is None or node.type != "string":
        return None
    return _text(node, source)[1:-1]


def _pattern(node: Node | None, source: bytes) -> str:
    """A parameter's name or destructuring shape, with every default value dropped."""
    if node is None:
        return ""
    if node.type in ("assignment_pattern", "object_assignment_pattern"):
        return _pattern(node.named_children[0] if node.named_children else None, source)
    if node.type == "rest_pattern":
        return "..." + _pattern(node.named_children[0] if node.named_children else None, source)
    if node.type == "pair_pattern":
        return _text(node.child_by_field_name("key"), source)
    if node.type == "object_pattern":
        return "{ " + ", ".join(_pattern(child, source) for child in node.named_children) + " }"
    if node.type == "array_pattern":
        return "[" + ", ".join(_pattern(child, source) for child in node.named_children) + "]"
    return _text(node, source)


def _param(node: Node, source: bytes) -> str:
    if node.type in ("required_parameter", "optional_parameter"):
        name = _pattern(node.child_by_field_name("pattern"), source)
        mark = "?" if node.type == "optional_parameter" else ""
        return f"{name}{mark}{_text(node.child_by_field_name('type'), source)}"
    return _pattern(node, source)


def _signature(name: str, function: Node | None, source: bytes) -> str:
    if function is None:
        return name
    generics = _text(function.child_by_field_name("type_parameters"), source)
    params = function.child_by_field_name("parameters")
    if params is not None:
        rendered = ", ".join(_param(child, source) for child in params.named_children if child.type != "comment")
    else:  # `x => ...`
        rendered = _pattern(function.child_by_field_name("parameter"), source)
    returns = _text(function.child_by_field_name("return_type"), source)
    return squash(f"{name}{generics}({rendered}){returns}")[:SIGNATURE_MAX]


def _inner_function(value: Node | None) -> Node | None:
    """The function in `const x = () => …` or `const x = memo(() => …)`."""
    if value is None:
        return None
    if value.type in _FUNCTIONS:
        return value
    if value.type == "call_expression":
        arguments = value.child_by_field_name("arguments")
        for argument in arguments.named_children if arguments else []:
            if argument.type in _FUNCTIONS:
                return argument
    return None


_ROUTE_VERBS = frozenset({"get", "post", "put", "patch", "delete", "all"})
_ROUTER = re.compile(r"^(app|server|router|api)$|(Router|App)$")


class _File:
    def __init__(self, source: bytes) -> None:
        self.source = source
        self.out = Parsed()
        self.exported_later: set[str] = set()

    def add(self, name: str, kind: str, exported: bool, signature: str | None, doc: str | None, node: Node) -> None:
        self.out.symbols.append(
            Sym(name, kind, exported, signature, doc, node.start_point[0] + 1, node.end_point[0] + 1)
        )

    def walk(self, root: Node | None, from_symbol: str | None) -> None:
        source, out = self.source, self.out
        stack = [root] if root else []
        while stack:
            node = stack.pop()
            if node.type in ("call_expression", "new_expression"):
                target = node.child_by_field_name("function") or node.child_by_field_name("constructor")
                arguments = node.child_by_field_name("arguments")
                first = arguments.named_children[0] if arguments and arguments.named_children else None
                if target is not None and target.type in ("identifier", "import"):
                    name = _text(target, source)
                    module = _string(first, source) if name in ("require", "import") else None
                    if module is not None:
                        out.imports.append(Imp(module))
                    elif target.type == "identifier":
                        out.calls.append(Call(from_symbol, None, name))
                elif target is not None and target.type == "member_expression":
                    owner = target.child_by_field_name("object")
                    if owner is not None and owner.type in ("identifier", "this"):
                        name = _text(target.child_by_field_name("property"), source)
                        holder = _text(owner, source)
                        path = _string(first, source) if name in _ROUTE_VERBS and _ROUTER.search(holder) else None
                        if path is not None and path.startswith("/"):
                            # Express-style `app.get("/path", handler)`. A router's mount prefix is not resolved.
                            verb = "ANY" if name == "all" else name.upper()
                            line = node.start_point[0] + 1
                            out.symbols.append(Sym(f"{verb} {path}", "route", None, None, None, line, node.end_point[0] + 1))
                        out.calls.append(Call(from_symbol, holder, name))
            elif node.type in ("jsx_opening_element", "jsx_self_closing_element"):
                name = _text(node.child_by_field_name("name"), source)
                if name[:1].isupper() and "." not in name:
                    out.calls.append(Call(from_symbol, None, name))
            stack.extend(reversed(node.children))

    def import_statement(self, node: Node) -> None:
        module = _string(node.child_by_field_name("source"), self.source)
        if module is None:
            return
        imp = Imp(module)
        stack = list(node.named_children)
        while stack:
            child = stack.pop()
            if child.type == "identifier":  # default import
                imp.names.append(("default", _text(child, self.source)))
            elif child.type == "namespace_import":
                imp.names.append((None, _text(child.named_children[0], self.source)))
            elif child.type == "import_specifier":
                name = _text(child.child_by_field_name("name"), self.source)
                alias = _text(child.child_by_field_name("alias"), self.source)
                imp.names.append((name, alias or name))
            elif child.type in ("import_clause", "named_imports"):
                stack.extend(child.named_children)
        self.out.imports.append(imp)

    def class_(self, node: Node, name: str, exported: bool, doc: str | None, span: Node) -> None:
        heritage = next((c for c in node.children if c.type == "class_heritage"), None)
        signature = squash(f"class {name} {_text(heritage, self.source)}")[:SIGNATURE_MAX]
        self.add(name, "class", exported, signature, doc, span)
        body = node.child_by_field_name("body")
        for member in body.named_children if body else []:
            member_name = _text(member.child_by_field_name("name"), self.source)
            function = member if member.type == "method_definition" else None
            if member.type in ("public_field_definition", "field_definition"):
                function = _inner_function(member.child_by_field_name("value"))
            if function is None or not member_name:
                self.walk(member, name)
                continue
            full = f"{name}.{member_name}"
            private = member_name.startswith("#") or any(
                c.type == "accessibility_modifier" and _text(c, self.source) != "public" for c in member.children
            )
            self.add(full, "method", exported and not private, _signature(member_name, function, self.source), None, member)
            self.walk(member, full)

    def declaration(self, node: Node, exported: bool, default: bool, doc: str | None, span: Node) -> None:
        source = self.source
        if node.type == "ambient_declaration" and node.named_children:
            node = node.named_children[0]
        name = _text(node.child_by_field_name("name"), source) or ("default" if default else "")
        if default and name:
            self.out.extra["default"] = name
        if node.type in ("function_declaration", "generator_function_declaration", "function_signature"):
            if name:
                self.add(name, "function", exported, _signature(name, node, source), doc, span)
            self.walk(node, name or None)
        elif node.type in ("class_declaration", "abstract_class_declaration", "class") and name:
            self.class_(node, name, exported, doc, span)
        elif node.type in _TYPE_KINDS and name:
            self.add(name, _TYPE_KINDS[node.type], exported, name, doc, span)
        elif node.type in ("lexical_declaration", "variable_declaration"):
            for declarator in (c for c in node.named_children if c.type == "variable_declarator"):
                target = declarator.child_by_field_name("name")
                value = declarator.child_by_field_name("value")
                if target is None or target.type != "identifier":
                    self.walk(declarator, None)
                    continue
                name = _text(target, source)
                function = _inner_function(value)
                if function is not None:
                    self.add(name, "function", exported, _signature(name, function, source), doc, span)
                    self.walk(value, name)
                else:
                    # The value is never recorded: only the name and its declared type.
                    declared = _text(declarator.child_by_field_name("type"), source)
                    self.add(name, "const", exported, squash(f"{name}{declared}")[:SIGNATURE_MAX], doc, span)
                    self.walk(value, name)
        elif node.type in _FUNCTIONS and default:
            self.add("default", "function", True, _signature("default", node, source), doc, span)
            self.out.extra["default"] = "default"
            self.walk(node, "default")
        elif node.type == "identifier" and default:
            self.exported_later.add(_text(node, source))
            self.out.extra["default"] = _text(node, source)
        else:
            self.walk(node, None)

    def program(self, root: Node) -> Parsed:
        doc: str | None = None
        for node in root.children:
            if node.type == "comment":
                text = _text(node, self.source)
                doc = first_line(text[3:-2]) if text.startswith("/**") else None
                continue
            if node.type == "import_statement":
                self.import_statement(node)
            elif node.type == "export_statement":
                default = any(child.type == "default" for child in node.children)
                module = _string(node.child_by_field_name("source"), self.source)
                declaration = node.child_by_field_name("declaration") or node.child_by_field_name("value")
                if module is not None:  # `export { a } from './b'`, `export * from './b'`
                    self.out.imports.append(Imp(module))
                elif declaration is not None:
                    self.declaration(declaration, True, default, doc, node)
                else:  # `export { a, b as c }`
                    for clause in (c for c in node.named_children if c.type == "export_clause"):
                        for specifier in clause.named_children:
                            self.exported_later.add(_text(specifier.child_by_field_name("name"), self.source))
            else:
                self.declaration(node, False, False, doc, node)
            doc = None
        for symbol in self.out.symbols:
            if symbol.name in self.exported_later or symbol.name.split(".")[0] in self.exported_later:
                symbol.exported = not (symbol.kind == "method" and symbol.exported is False)
        # A local const that is not exported is an implementation detail, not part of the map.
        self.out.symbols = [s for s in self.out.symbols if s.kind != "const" or s.exported]
        return self.out


def parse(source: bytes, grammar: str) -> Parsed:
    return _File(source).program(_PARSERS[grammar].parse(source).root_node)
