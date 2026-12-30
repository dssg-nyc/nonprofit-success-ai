import json

from code_map import parse_python, parse_ts
from code_map.parse_other import parse_notebook, parse_r, parse_sql


def _symbols(parsed):
    return {s.name: s for s in parsed.symbols}


PY = b'''
import os
from .store import save as keep

class Report:
    """Builds the report.

    More detail that is not recorded."""

    def run(self, rows, limit=10, *, token="hunter2-not-recorded"):
        return self._clean(rows)

    def _clean(self, rows):
        return keep(rows)

def _helper(): ...

@router.post("/reports")
def create(body: dict = None):
    return Report().run(body)
'''


def test_python_symbols_and_signatures_without_default_values():
    parsed = parse_python.parse(PY)
    symbols = _symbols(parsed)
    assert symbols["Report"].kind == "class"
    assert symbols["Report"].doc == "Builds the report."
    assert symbols["Report.run"].kind == "method"
    assert symbols["Report.run"].signature == "run(self, rows, limit, *, token)"
    assert symbols["Report._clean"].exported is False
    assert symbols["_helper"].exported is False
    assert symbols["create"].signature == "create(body: dict)"
    assert "hunter2" not in repr(parsed)


def test_python_imports_calls_and_decorator_routes():
    parsed = parse_python.parse(PY)
    assert [(i.module, i.names) for i in parsed.imports] == [("os", [(None, "os")]), (".store", [("save", "keep")])]
    calls = {(c.from_symbol, c.qualifier, c.name) for c in parsed.calls}
    assert ("Report.run", "self", "_clean") in calls
    assert ("Report._clean", None, "keep") in calls
    assert ("create", None, "Report") in calls
    route = _symbols(parsed)["POST /reports"]
    assert (route.kind, route.signature) == ("route", "create")


TS = b'''
import React, { useState } from "react";
import * as api from "@/lib/api";
import type { Row } from "./types";

/** One card on the board. */
export function Card({ title, open = false }: Props, size = 3): JSX.Element {
  return <Badge label={format(title)} />;
}
export const useRows = (limit: number = 5) => api.load(limit);
const hidden = () => 1;
export interface Props { title: string; open?: boolean }
export type Id = string;
export enum Mode { A, B }
export const LIMIT: number = 5;
const secret = "not-recorded";
class Store { save(row: Row) { return this.check(row); } check(row: Row) { return true; } }
export default Store;
'''


def test_typescript_symbols():
    parsed = parse_ts.parse(TS, "tsx")
    symbols = _symbols(parsed)
    kinds = {name: (s.kind, s.exported) for name, s in symbols.items()}
    assert kinds["Card"] == ("function", True)
    assert kinds["useRows"] == ("function", True)
    assert kinds["hidden"] == ("function", False)
    assert kinds["Props"] == ("interface", True)
    assert kinds["Id"] == ("type", True)
    assert kinds["Mode"] == ("enum", True)
    assert kinds["LIMIT"] == ("const", True)
    assert kinds["Store"] == ("class", True)
    assert kinds["Store.save"][0] == "method"
    assert "secret" not in symbols
    assert symbols["Card"].doc == "One card on the board."
    assert symbols["Card"].signature == "Card({ title, open }: Props, size): JSX.Element"
    assert symbols["useRows"].signature == "useRows(limit: number)"
    assert parsed.extra["default"] == "Store"
    assert "not-recorded" not in repr(parsed)


def test_typescript_imports_and_calls():
    parsed = parse_ts.parse(TS, "tsx")
    imports = {i.module: i.names for i in parsed.imports}
    assert sorted(imports["react"]) == [("default", "React"), ("useState", "useState")]
    assert imports["@/lib/api"] == [(None, "api")]
    assert imports["./types"] == [("Row", "Row")]
    calls = {(c.from_symbol, c.qualifier, c.name) for c in parsed.calls}
    assert ("Card", None, "Badge") in calls
    assert ("Card", None, "format") in calls
    assert ("useRows", "api", "load") in calls
    assert ("Store.save", "this", "check") in calls


def _notebook(cells, kernel="python3"):
    return json.dumps({"metadata": {"kernelspec": {"name": kernel}}, "nbformat": 4, "cells": cells}).encode()


def test_notebook_reads_code_and_headings_and_never_outputs():
    raw = _notebook(
        [
            {"cell_type": "markdown", "source": ["# Load the data\n", "Some prose about a person.\n", "## Clean"]},
            {
                "cell_type": "code",
                "source": ["%matplotlib inline\n", "!pip install pandas\n", "import pandas as pd\n"],
                "outputs": [{"output_type": "stream", "text": ["OUTPUT-ROW-jane,555-0100\n"]}],
            },
            {
                "cell_type": "code",
                "source": "def tidy(frame, drop=True):\n    return frame\n\ntidy(pd.DataFrame())\n",
                "outputs": [{"data": {"text/html": "<td>OUTPUT-ROW-html</td>"}}],
            },
        ]
    )
    parsed = parse_notebook(raw)
    symbols = _symbols(parsed)
    assert [(s.name, s.kind) for s in parsed.symbols if s.kind == "section"] == [
        ("Load the data", "section"),
        ("Clean", "section"),
    ]
    assert symbols["tidy"].signature == "tidy(frame, drop)"
    assert [i.module for i in parsed.imports] == ["pandas"]
    assert (None, None, "tidy") in {(c.from_symbol, c.qualifier, c.name) for c in parsed.calls}
    assert parsed.extra["kernel"] == "python"
    assert parsed.loc == 4  # the magic and shell lines are not counted
    assert "OUTPUT-ROW" not in repr(parsed)
    assert "prose" not in repr(parsed)


def test_r_notebook_gets_imports_only():
    parsed = parse_notebook(_notebook([{"cell_type": "code", "source": "library(dplyr)\nf <- function(x) x\n"}], "ir"))
    assert [i.module for i in parsed.imports] == ["dplyr"]
    assert parsed.symbols == []


def test_sql_tables_and_no_values():
    parsed = parse_sql(
        "-- create table commented_out (id int);\n"
        "create table if not exists public.grants (id bigint);\n"
        "CREATE TABLE \"Notes\" (id int);\n"
        "insert into grants values ('ROW-VALUE');\n"
    )
    assert [(s.name, s.kind) for s in parsed.symbols] == [("public.grants", "table"), ("Notes", "table")]
    assert "ROW-VALUE" not in repr(parsed)


def test_r_imports():
    parsed = parse_r("library(dplyr)\nrequire(\"sf\")\nx <- tidyr::pivot_longer(d)\n# library(ignored)\n")
    assert sorted(i.module for i in parsed.imports) == ["dplyr", "sf", "tidyr"]


def test_express_routes():
    source = b'''
const app = express();
app.get("/api/bills/:id", (req, res) => res.json(load(req.params.id)));
app.all("/api/any", handler);
client.get("/not/a/route");
app.get(name);
'''
    parsed = parse_ts.parse(source, "typescript")
    assert [(s.name, s.kind, s.start_line) for s in parsed.symbols] == [
        ("GET /api/bills/:id", "route", 3),
        ("ANY /api/any", "route", 4),
    ]
