import { describe, expect, it } from 'vitest';
import { validationCopy } from '../demo/src/content/validation';
import { reportFeedback } from '../demo/src/reportFeedback';
import type { DailyReport, MaterialMapping } from '../src/engine/types';
import type { Issue } from '../src/engine/validateReport';

const report: DailyReport = {
  id: 'example', date: '2026-01-01', status: 'draft', plates: 2, areaPerPlateM2: 1, dayTotalPlates: 2,
  materials: [{ material: 'Sample aggregate', kg: 6 }], scrap: [], shiftMin: 20, downtimeMin: 0, notes: '',
};

describe('reportFeedback', () => {
  it('uses catalog copy and the engine issue’s exact field rather than displaying engine text', () => {
    const issue: Issue = { code: 'NO_PRICE', severity: 'error', path: 'materials[0].material', message: 'Internal detail.' };

    const result = reportFeedback(report, [issue], {}, []);

    expect(result[0]).toMatchObject({
      path: issue.path, title: validationCopy.NO_PRICE.title, problem: validationCopy.NO_PRICE.problem,
      fix: validationCopy.NO_PRICE.fix, tone: issue.severity, materials: ['Sample aggregate'],
    });
    expect(JSON.stringify(result)).not.toContain(issue.message);
  });

  it('keeps the names on a usage warning and focuses a matching material comment', () => {
    const materials = ['Sample aggregate', 'Sample sand'];
    const mappings: MaterialMapping[] = [{ recipeRow: 0, kind: 'other', materials }];
    const issue: Issue = {
      code: 'USAGE_OUT_OF_TOLERANCE', severity: 'warning', path: 'materials',
      message: 'Material usage for Sample aggregate and Sample sand is outside tolerance. A comment is recorded.',
    };

    expect(reportFeedback(report, [issue], {}, mappings)[0]).toMatchObject({
      path: 'materials[0].comment', materials, title: validationCopy.USAGE_OUT_OF_TOLERANCE.title,
    });
  });

  it('gives input feedback precedence when the engine also flags that field', () => {
    const issue: Issue = { code: 'INVALID_PLATES', severity: 'error', path: 'areaPerPlateM2', message: 'Invalid area.' };
    const numbers = { areaPerPlateM2: { tone: 'error', message: 'Enter a value greater than zero.' } } as const;

    expect(reportFeedback(report, [issue], numbers, [])).toMatchObject([
      { path: 'areaPerPlateM2', title: numbers.areaPerPlateM2.message, input: true },
    ]);
  });

  it('includes a missing date and a sale-price input advisory in the summary', () => {
    const numbers = { salePrice: { tone: 'error', message: 'Enter a value greater than zero.' } } as const;

    expect(reportFeedback({ ...report, date: '' }, [], numbers, []).map(({ path }) => path)).toEqual(['date', 'salePrice']);
  });
});
