import { describe, expect, it } from 'vitest';
import type { DailyReport } from '../src/engine/types';
import { parseReportNumber, readReportNumbers } from '../demo/src/reportNumbers';

const report: DailyReport = {
  id: 'r', date: '2026-01-01', status: 'draft', plates: 10, areaPerPlateM2: 2, dayTotalPlates: 10,
  materials: [{ material: 'A', kg: 30 }], scrap: [{ qty: 1, unit: 'plate', reason: 'Crack' }],
  shiftMin: 30, downtimeMin: 0, notes: '', declaredAreaM2: 20,
};

describe('parseReportNumber', () => {
  it.each([
    ['0', 0], [' 1,234.50 ', 1234.5], ['.25', 0.25], ['2.', 2], ['1,000,000,000', 1_000_000_000],
  ])('accepts and normalizes %j', (input, value) => {
    expect(parseReportNumber(input, 'nonnegative')).toEqual({ kind: 'value', value });
  });

  it.each(['-1', '-0', 'NaN', 'Infinity', '1e3', '1,5', '1.2.3', 'abc', '1,23,456', '0.0000001'])('rejects %j', (input) => {
    expect(parseReportNumber(input, 'nonnegative')).toMatchObject({ kind: 'invalid', issue: { tone: 'error' } });
  });

  it('distinguishes an empty optional field from an empty required field', () => {
    expect(parseReportNumber(' ', 'optional')).toEqual({ kind: 'omitted' });
    expect(parseReportNumber(' ', 'nonnegative')).toMatchObject({ kind: 'invalid' });
  });

  it('rejects numbers above the maximum as an error', () => {
    expect(parseReportNumber('1,000,000,001', 'nonnegative')).toMatchObject({ kind: 'invalid', issue: { tone: 'error' } });
  });

  it('requires positive values in area, shift, and sale inputs and whole production counts', () => {
    expect(parseReportNumber('0', 'positive')).toMatchObject({ kind: 'invalid' });
    expect(parseReportNumber('2.5', 'positive-integer')).toMatchObject({ kind: 'invalid' });
    expect(parseReportNumber('2', 'positive-integer')).toEqual({ kind: 'value', value: 2 });
  });
});

describe('readReportNumbers', () => {
  it('projects valid edits immediately without mutating the report', () => {
    const next = readReportNumbers(report, { plates: ' 8 ', 'materials[0].kg': '1,250', declaredAreaM2: '' });

    expect(next.issues).toEqual({});
    expect(next.report.plates).toBe(8);
    expect(next.report.materials[0]?.kg).toBe(1250);
    expect(next.report).not.toHaveProperty('declaredAreaM2');
    expect(report.plates).toBe(10);
  });

  it('does not carry forward old values for invalid required or optional entries', () => {
    const next = readReportNumbers(report, { 'materials[0].kg': '-5', declaredAreaM2: 'bad' });

    expect(next.issues['materials[0].kg']).toBeDefined();
    expect(next.issues.declaredAreaM2).toBeDefined();
    expect(next.report.materials[0]?.kg).toBeNaN();
    expect(next.report).not.toHaveProperty('declaredAreaM2');
  });

  it.each(['10', '11'])('requires remaining good production area when scrap is %s plates', (scrapQuantity) => {
    const next = readReportNumbers(report, { 'scrap[0].qty': scrapQuantity });

    expect(next.issues['scrap[0].qty']?.message).toMatch(/good production area/i);
  });

  it('keeps sale-price input independent from the report projection', () => {
    expect(readReportNumbers(report, { salePrice: '0' })).toMatchObject({ report, issues: {} });
  });
});
