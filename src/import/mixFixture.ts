// Adapter from the gitignored fixtures/mix.json (written by tools/export_fixtures.py)
// to the engine input. Validates the shape by hand: the fixture is external data.
// Error messages name the path and the rule, never the value, so they are safe to print.
import type { ConsumableLine, LaborLine, RecipeLine, StandardCostInput } from '../engine/types';

export const GOLDEN_CELLS = ['M48', 'K60', 'I86', 'I87', 'I88', 'I91', 'I93', 'I94'] as const;
export type GoldenCell = (typeof GOLDEN_CELLS)[number];

/** K52..K59 = E * ((G + I) / 30). */
export const DAYS_PER_MONTH = 30;

export interface MixRecipeLine extends RecipeLine {
  name: string;
}
export interface MixLaborLine extends LaborLine {
  row: number;
  role: string;
}
export type MixConsumableLine = ConsumableLine & { row: number; name: string };

export interface MixProduct {
  sheet: string;
  code: string;
  oracleCode: string | null;
  description: string;
  label: string;
  group: string;
  productionPerShift: number;
  recipe: MixRecipeLine[];
  faceYield: number | null;
  backYield: number | null;
  wastePct: number;
  labor: MixLaborLine[];
  consumables: MixConsumableLine[];
  depreciationPerUnit: number;
  overheadPerUnit: number;
  depreciationPerShift: number;
  overheadPerShift: number;
  markupPct: number;
  expected: Record<GoldenCell, number>;
}

export interface MixFixture {
  source: string;
  productCount: number;
  products: MixProduct[];
}

type Json = Record<string, unknown>;

function fail(path: string, rule: string): never {
  throw new TypeError(`mix fixture: ${path} must be ${rule}`);
}

function obj(value: unknown, path: string): Json {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(path, 'an object');
  return value as Json;
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, 'an array');
  return value;
}

function num(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'a finite number');
  return value;
}

function numOrNull(value: unknown, path: string): number | null {
  return value === null ? null : num(value, path);
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') fail(path, 'a string');
  return value;
}

function strOrNull(value: unknown, path: string): string | null {
  return value === null ? null : str(value, path);
}

function parseRecipeLine(value: unknown, at: string): MixRecipeLine {
  const line = obj(value, at);
  return {
    row: num(line.row, `${at}.row`),
    name: str(line.name, `${at}.name`),
    faceKg: numOrNull(line.faceKg, `${at}.faceKg`),
    backKg: numOrNull(line.backKg, `${at}.backKg`),
    pricePerKg: numOrNull(line.pricePerKg, `${at}.pricePerKg`),
  };
}

function parseLaborLine(value: unknown, at: string): MixLaborLine {
  const line = obj(value, at);
  return {
    row: num(line.row, `${at}.row`),
    role: str(line.role, `${at}.role`),
    headcount: num(line.headcount, `${at}.headcount`),
    salary: num(line.salary, `${at}.salary`),
    allowance: numOrNull(line.allowance, `${at}.allowance`),
  };
}

function parseConsumable(value: unknown, at: string): MixConsumableLine {
  const line = obj(value, at);
  const row = num(line.row, `${at}.row`);
  const name = str(line.name, `${at}.name`);
  switch (line.kind) {
    case 'perPallet':
      return { row, name, kind: 'perPallet', price: num(line.price, `${at}.price`), unitsPerPallet: num(line.unitsPerPallet, `${at}.unitsPerPallet`) };
    case 'qtyTimesPrice':
      return { row, name, kind: 'qtyTimesPrice', qty: num(line.qty, `${at}.qty`), price: num(line.price, `${at}.price`) };
    case 'fixed':
      return { row, name, kind: 'fixed', amount: num(line.amount, `${at}.amount`) };
    default:
      return fail(`${at}.kind`, 'perPallet, qtyTimesPrice or fixed');
  }
}

function parseExpected(value: unknown, at: string): Record<GoldenCell, number> {
  const e = obj(value, at);
  return Object.fromEntries(GOLDEN_CELLS.map((cell) => [cell, num(e[cell], `${at}.${cell}`)])) as Record<GoldenCell, number>;
}

function parseProduct(value: unknown, at: string): MixProduct {
  const p = obj(value, at);
  return {
    sheet: str(p.sheet, `${at}.sheet`),
    code: str(p.code, `${at}.code`),
    oracleCode: strOrNull(p.oracleCode, `${at}.oracleCode`),
    description: str(p.description, `${at}.description`),
    label: str(p.label, `${at}.label`),
    group: str(p.group, `${at}.group`),
    productionPerShift: num(p.productionPerShift, `${at}.productionPerShift`),
    recipe: arr(p.recipe, `${at}.recipe`).map((line, i) => parseRecipeLine(line, `${at}.recipe[${i}]`)),
    faceYield: numOrNull(p.faceYield, `${at}.faceYield`),
    backYield: numOrNull(p.backYield, `${at}.backYield`),
    wastePct: num(p.wastePct, `${at}.wastePct`),
    labor: arr(p.labor, `${at}.labor`).map((line, i) => parseLaborLine(line, `${at}.labor[${i}]`)),
    consumables: arr(p.consumables, `${at}.consumables`).map((line, i) => parseConsumable(line, `${at}.consumables[${i}]`)),
    depreciationPerUnit: num(p.depreciationPerUnit, `${at}.depreciationPerUnit`),
    overheadPerUnit: num(p.overheadPerUnit, `${at}.overheadPerUnit`),
    depreciationPerShift: num(p.depreciationPerShift, `${at}.depreciationPerShift`),
    overheadPerShift: num(p.overheadPerShift, `${at}.overheadPerShift`),
    markupPct: num(p.markupPct, `${at}.markupPct`),
    expected: parseExpected(p.expected, `${at}.expected`),
  };
}

/** Parses the exporter's JSON. Extra root keys (missingCodes, skipped, warnings) are ignored. */
export function parseMixFixture(data: unknown): MixFixture {
  const root = obj(data, 'root');
  const products = arr(root.products, 'products').map((p, i) => parseProduct(p, `products[${i}]`));
  const productCount = num(root.productCount, 'productCount');
  if (productCount !== products.length) fail('productCount', `equal to products.length (${products.length})`);
  return { source: str(root.source, 'source'), productCount, products };
}

export function toStandardCostInput(product: MixProduct): StandardCostInput {
  return {
    recipe: product.recipe,
    faceYield: product.faceYield,
    backYield: product.backYield,
    wastePct: product.wastePct,
    labor: product.labor,
    daysPerMonth: DAYS_PER_MONTH,
    productionPerShift: product.productionPerShift,
    consumables: product.consumables,
    depreciationPerUnit: product.depreciationPerUnit,
    overheadPerUnit: product.overheadPerUnit,
    markupPct: product.markupPct,
  };
}

/** I71 + I72: overhead the sheet records per shift but never links into the cost chain (Phase 1b toggle). */
export function unlinkedOverheadPerShift(product: MixProduct): number {
  return product.depreciationPerShift + product.overheadPerShift;
}
