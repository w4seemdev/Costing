"""Read-only exporter: Mix.xlsx product sheets -> fixtures/mix.json.

The source workbook is copied to a temp folder and loaded twice: once with
formulas (to verify every product sheet still follows the template) and once
with the cached values Excel last calculated (the inputs and the golden
outputs). Nothing is ever saved back to any workbook.

Exit codes: 0 written, 1 template deviation (nothing written), 2 bad arguments.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

import openpyxl

PRODUCT_CODE = re.compile(r"PR-(\d{4})")
ORACLE_CODE = re.compile(r"\(\s*(\d+|K\d+)\s*\)", re.IGNORECASE)

RECIPE_ROWS = range(31, 47)
LABOR_ROWS = range(52, 60)
PALLET_ROW = 63
FIXED_CONSUMABLE_ROWS = range(64, 68)
QTY_PRICE_ROWS = (68, 69)

EXPECTED_FORMULAS: dict[str, str] = {
    "M48": "=IFERROR(SUMPRODUCT(E31:E46,M31:M46)/E47,0)+IFERROR(SUMPRODUCT(I31:I46,M31:M46)/I47,0)",
    **{f"K{r}": f"=E{r}*((G{r}+I{r})/30)" for r in LABOR_ROWS},
    "K60": "=SUM(K52:K59)",
    "K63": "=I63/E63",
    "K68": "=E68*I68",
    "K69": "=E69*I69",
    "I86": "=M48/(1-E48)",
    "I87": "=K60/E27",
    "I88": "=SUM(K63:K69)",
    "I91": "=SUM(I86:I90)",
    "I93": "=I91*(1+I92)",
    "I94": "=I93-I91",
}
CACHED_OUTPUT_CELLS = ("M48", "K60", "I86", "I87", "I88", "I91", "I93", "I94")
LITERAL_CELLS = ("K64", "K65", "K66", "K67", "I89", "I90", "I92")

NumberReader = Callable[[str], "float | None"]


@dataclass
class Fixture:
    products: list[dict[str, Any]] = field(default_factory=list)
    skipped: list[dict[str, Any]] = field(default_factory=list)
    deviations: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    missing_codes: list[str] = field(default_factory=list)


def normalize_formula(value: Any) -> str | None:
    text = getattr(value, "text", value)  # ArrayFormula keeps its text in .text
    if not isinstance(text, str) or not text.startswith("="):
        return None
    return re.sub(r"\s+", "", text).upper()


NORMALIZED_FORMULAS = {ref: normalize_formula(f) for ref, f in EXPECTED_FORMULAS.items()}


def clean_text(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def oracle_code(description: str | None) -> str | None:
    if not description:
        return None
    match = ORACLE_CODE.search(description)
    return match.group(1).upper() if match else None


def missing_codes(codes: list[str]) -> list[str]:
    numbers = sorted({int(m.group(1)) for c in codes if (m := PRODUCT_CODE.fullmatch(c))})
    if not numbers:
        return []
    present = set(numbers)
    return [f"PR-{n:04d}" for n in range(numbers[0], numbers[-1] + 1) if n not in present]


def product_code(ws) -> str | None:
    value = clean_text(ws["M2"].value)
    return value if value and PRODUCT_CODE.fullmatch(value) else None


def is_standard(ws) -> bool:
    return normalize_formula(ws["M48"].value) == NORMALIZED_FORMULAS["M48"]


def read_number(ws, ref: str, sheet: str, warnings: list[str]) -> float | None:
    value = ws[ref].value
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    warnings.append(f"{sheet}!{ref}: non-numeric value {value!r} read as blank")
    return None


def check_formulas(ws, sheet: str) -> list[str]:
    problems = []
    for ref, formula in EXPECTED_FORMULAS.items():
        if normalize_formula(ws[ref].value) != NORMALIZED_FORMULAS[ref]:
            problems.append(f"{sheet}!{ref}: expected {formula}, found {ws[ref].value!r}")
    for ref in LITERAL_CELLS:
        if normalize_formula(ws[ref].value) is not None:
            problems.append(f"{sheet}!{ref}: expected a typed value, found formula {ws[ref].value!r}")
    return problems


def read_expected(ws, sheet: str) -> tuple[dict[str, float], list[str]]:
    expected, problems = {}, []
    for ref in CACHED_OUTPUT_CELLS:
        value = ws[ref].value
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            expected[ref] = float(value)
        else:
            problems.append(
                f"{sheet}!{ref}: no numeric cached value ({value!r}); "
                "recalculate the workbook in Excel so the cache is filled"
            )
    return expected, problems


def name_of(ws, row: int) -> str | None:
    return clean_text(ws[f"B{row}"].value)


def recipe_line(ws, row: int, num: NumberReader) -> dict[str, Any]:
    return {
        "row": row,
        "name": name_of(ws, row),
        "faceKg": num(f"E{row}"),
        "backKg": num(f"I{row}"),
        "pricePerKg": num(f"M{row}"),
    }


def labor_line(ws, row: int, num: NumberReader) -> dict[str, Any]:
    return {
        "row": row,
        "role": name_of(ws, row),
        "headcount": num(f"E{row}"),
        "salary": num(f"G{row}"),
        "allowance": num(f"I{row}"),
    }


def consumable_lines(ws, num: NumberReader) -> list[dict[str, Any]]:
    pallet = {
        "row": PALLET_ROW,
        "name": name_of(ws, PALLET_ROW),
        "kind": "perPallet",
        "price": num(f"I{PALLET_ROW}"),
        "unitsPerPallet": num(f"E{PALLET_ROW}"),
    }
    fixed = [
        {"row": r, "name": name_of(ws, r), "kind": "fixed", "amount": num(f"K{r}")}
        for r in FIXED_CONSUMABLE_ROWS
    ]
    qty_price = [
        {"row": r, "name": name_of(ws, r), "kind": "qtyTimesPrice", "qty": num(f"E{r}"), "price": num(f"I{r}")}
        for r in QTY_PRICE_ROWS
    ]
    return [pallet, *fixed, *qty_price]


def export_product(ws, sheet: str, code: str, warnings: list[str]) -> dict[str, Any]:
    def num(ref: str) -> float | None:
        return read_number(ws, ref, sheet, warnings)

    description = clean_text(ws["E8"].value)
    return {
        "sheet": sheet,
        "code": code,
        "oracleCode": oracle_code(description),
        "description": description,
        "label": clean_text(ws["G9"].value),
        "group": clean_text(ws["K6"].value),
        "productionPerShift": num("E27"),
        "recipe": [recipe_line(ws, r, num) for r in RECIPE_ROWS],
        "faceYield": num("E47"),
        "backYield": num("I47"),
        "wastePct": num("E48"),
        "labor": [labor_line(ws, r, num) for r in LABOR_ROWS],
        "consumables": consumable_lines(ws, num),
        "depreciationPerUnit": num("I89"),
        "overheadPerUnit": num("I90"),
        "depreciationPerShift": num("I71"),
        "overheadPerShift": num("I72"),
        "markupPct": num("I92"),
    }


def classify_sheets(wf, fixture: Fixture) -> dict[str, list[str]]:
    """Return {code: [standard sheet names]}; log skips and layout deviations."""
    standard: dict[str, list[str]] = {}
    nonstandard: list[tuple[str, str]] = []
    for name in wf.sheetnames:
        code = product_code(wf[name])
        if code is None:
            fixture.skipped.append({"sheet": name, "code": None, "reason": "no product code in M2"})
        elif is_standard(wf[name]):
            standard.setdefault(code, []).append(name)
        else:
            nonstandard.append((name, code))
    for name, code in nonstandard:
        if code in standard:
            reason = f"non-standard layout; {code} is exported from sheet {standard[code][0]!r}"
            fixture.skipped.append({"sheet": name, "code": code, "reason": reason})
        else:
            fixture.deviations.append(f"{name}!M48: {code} has a non-standard layout and no standard sheet")
    for code, names in standard.items():
        if len(names) > 1:
            fixture.deviations.append(f"{code}: standard layout on more than one sheet {names}")
    return standard


def build_fixture(wf, wv) -> Fixture:
    fixture = Fixture()
    standard = classify_sheets(wf, fixture)
    for code in sorted(standard):
        for sheet in standard[code]:
            fixture.deviations.extend(check_formulas(wf[sheet], sheet))
            product = export_product(wv[sheet], sheet, code, fixture.warnings)
            expected, problems = read_expected(wv[sheet], sheet)
            fixture.deviations.extend(problems)
            fixture.products.append({**product, "expected": expected})
    fixture.missing_codes = missing_codes(list(standard))
    return fixture


def load_fixture(src: Path) -> Fixture:
    with tempfile.TemporaryDirectory(prefix="mix-export-") as tmp:
        copy = Path(tmp) / f"source-copy{src.suffix}"
        shutil.copyfile(src, copy)
        wf = openpyxl.load_workbook(copy, data_only=False)
        wv = openpyxl.load_workbook(copy, data_only=True)
        return build_fixture(wf, wv)


def write_json(out: Path, fixture: Fixture, source_name: str) -> None:
    payload = {
        "source": source_name,
        "productCount": len(fixture.products),
        "products": fixture.products,
        "skipped": fixture.skipped,
        "missingCodes": fixture.missing_codes,
        "warnings": fixture.warnings,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def print_summary(fixture: Fixture) -> None:
    print(f"products exported: {len(fixture.products)}")
    for skip in fixture.skipped:
        print(f"skipped: {skip['sheet']!r} ({skip['reason']})")
    if fixture.missing_codes:
        print("missing codes: " + ", ".join(fixture.missing_codes))
    for warning in fixture.warnings:
        print(f"warning: {warning}")
    for deviation in fixture.deviations:
        print(f"DEVIATION: {deviation}", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Export Mix.xlsx product sheets to JSON (read-only).")
    parser.add_argument("--src", required=True, type=Path, help="source workbook (never modified)")
    parser.add_argument("--out", required=True, type=Path, help="output .json path")
    args = parser.parse_args(argv)
    if args.out.suffix.lower() != ".json" or args.out.resolve() == args.src.resolve():
        print("error: --out must be a .json file and must not be the source workbook", file=sys.stderr)
        return 2
    if not args.src.is_file():
        print(f"error: source workbook not found: {args.src}", file=sys.stderr)
        return 2
    fixture = load_fixture(args.src)
    print_summary(fixture)
    if fixture.deviations:
        print(f"FAILED: {len(fixture.deviations)} template deviation(s); nothing written.", file=sys.stderr)
        return 1
    write_json(args.out, fixture, args.src.name)
    print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
