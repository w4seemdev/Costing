"""Synthetic tests for export_fixtures. Invented numbers only, no company data."""
from __future__ import annotations

import openpyxl
import pytest

import export_fixtures as ef

INPUTS = {
    "E27": 1000, "E47": 10, "I47": 20, "E48": 0.05,
    "E38": 1, "I38": 2, "M38": 0.5,
    "E39": 3, "I39": 4, "M39": 0.25,
    "E52": 2, "G52": 1500, "I52": None,
    "E63": 10, "I63": 20, "K64": 0.1, "K65": 0.2, "K66": 0.3, "K67": 0.4,
    "E68": 1, "I68": 0.5, "E69": 1, "I69": 0,
    "I71": 600, "I72": 400, "I89": 0, "I90": 0, "I92": 0.3,
}


def new_pair() -> tuple[openpyxl.Workbook, openpyxl.Workbook]:
    pair = (openpyxl.Workbook(), openpyxl.Workbook())
    for wb in pair:
        wb.remove(wb.active)
    return pair


def add_sheet(wf, wv, title: str, code: str, *, standard: bool = True) -> None:
    f, v = wf.create_sheet(title), wv.create_sheet(title)
    for ws in (f, v):
        ws["M2"] = code
        ws["E8"] = "Test block 200x100 ( 1234 ) (Tiles)"
        ws["G9"] = " test label "
        ws["K6"] = "Interlock"
        ws["B38"] = "Pigments"
        ws["B39"] = "Pigments"
    for ref, formula in ef.EXPECTED_FORMULAS.items():
        f[ref] = formula
    if not standard:
        f["M48"] = "=SUM(E31:E46)"
    for ref, value in INPUTS.items():
        f[ref] = value
        v[ref] = value
    for ref in ef.CACHED_OUTPUT_CELLS:
        v[ref] = 1.5


def test_exports_recipe_by_row_even_with_duplicate_names():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    result = ef.build_fixture(wf, wv)
    assert result.deviations == []
    product = result.products[0]
    rows = {line["row"]: line for line in product["recipe"]}
    assert len(product["recipe"]) == 16
    assert rows[38] == {"row": 38, "name": "Pigments", "faceKg": 1.0, "backKg": 2.0, "pricePerKg": 0.5}
    assert rows[39] == {"row": 39, "name": "Pigments", "faceKg": 3.0, "backKg": 4.0, "pricePerKg": 0.25}
    assert rows[31]["faceKg"] is None


def test_exports_header_labor_consumables_and_expected():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    product = ef.build_fixture(wf, wv).products[0]
    assert product["code"] == "PR-0001"
    assert product["oracleCode"] == "1234"
    assert product["label"] == "test label"
    assert product["productionPerShift"] == 1000.0
    assert product["labor"][0] == {"row": 52, "role": None, "headcount": 2.0, "salary": 1500.0, "allowance": None}
    assert len(product["labor"]) == 8
    kinds = [line["kind"] for line in product["consumables"]]
    assert kinds == ["perPallet", "fixed", "fixed", "fixed", "fixed", "qtyTimesPrice", "qtyTimesPrice"]
    assert product["consumables"][0]["unitsPerPallet"] == 10.0
    assert product["depreciationPerShift"] == 600.0
    assert product["overheadPerShift"] == 400.0
    assert product["expected"]["I91"] == 1.5


@pytest.mark.parametrize(
    ("description", "expected"),
    [
        ("Paver -STD-200x100x60 MM GREY Normal( 450 ) PLAIN ", "450"),
        ("Kerb (sample) ( 4521 ) (Type-1)", "4521"),
        ("Tile (7310 ) (Polished)", "7310"),
        ("Block (k1) (CR)", "K1"),
        ("No code here (Rough)", None),
        (None, None),
    ],
)
def test_oracle_code_takes_first_code_parenthesis(description, expected):
    assert ef.oracle_code(description) == expected


def test_formula_deviation_is_reported():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    wf["A"]["I87"] = "=K60/3000"
    result = ef.build_fixture(wf, wv)
    assert any("A!I87" in d for d in result.deviations)


def test_formula_in_literal_input_cell_is_reported():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    wf["A"]["I90"] = "=I72/E27"
    assert any("A!I90" in d for d in ef.build_fixture(wf, wv).deviations)


def test_whitespace_and_case_in_formulas_are_ignored():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    wf["A"]["I86"] = "= m48 / ( 1 - e48 )"
    assert ef.build_fixture(wf, wv).deviations == []


def test_nonstandard_duplicate_is_skipped_but_unique_is_deviation():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    add_sheet(wf, wv, "stale copy", "PR-0001", standard=False)
    add_sheet(wf, wv, "odd", "PR-0002", standard=False)
    result = ef.build_fixture(wf, wv)
    assert [s["sheet"] for s in result.skipped] == ["stale copy"]
    assert any("odd" in d for d in result.deviations)
    assert len(result.products) == 1


def test_duplicate_standard_codes_are_deviation():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    add_sheet(wf, wv, "B", "PR-0001")
    assert any("PR-0001" in d for d in ef.build_fixture(wf, wv).deviations)


def test_missing_cached_value_is_deviation():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    wv["A"]["I91"] = None
    assert any("A!I91" in d and "recalculate" in d for d in ef.build_fixture(wf, wv).deviations)


def test_non_numeric_input_becomes_null_with_warning():
    wf, wv = new_pair()
    add_sheet(wf, wv, "A", "PR-0001")
    wv["A"]["E33"] = "."
    result = ef.build_fixture(wf, wv)
    rows = {line["row"]: line for line in result.products[0]["recipe"]}
    assert rows[33]["faceKg"] is None
    assert any("A!E33" in w for w in result.warnings)


def test_missing_codes_reports_gaps():
    assert ef.missing_codes(["PR-0000", "PR-0001", "PR-0003", "PR-0005"]) == ["PR-0002", "PR-0004"]
    assert ef.missing_codes([]) == []


def test_main_refuses_non_json_output(tmp_path):
    src = tmp_path / "in.xlsx"
    src.write_bytes(b"")
    assert ef.main(["--src", str(src), "--out", str(tmp_path / "out.xlsx")]) == 2
