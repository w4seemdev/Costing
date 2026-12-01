import { describe, expect, it } from 'vitest';
import { costVariancePresentation, reportIssueSection, reportStatusSteps } from '../demo/src/reportPresentation';
import { dec } from '../src/engine/money';

describe('reportStatusSteps', () => {
  it.each([
    ['draft', ['current', 'upcoming', 'upcoming']],
    ['submitted', ['complete', 'current', 'upcoming']],
    ['approved', ['complete', 'complete', 'current']],
  ] as const)('shows completed and upcoming steps for a %s report', (status, states) => {
    const steps = reportStatusSteps(status);

    expect(steps.map(({ label }) => label)).toEqual(['Draft', 'Submitted', 'Approved']);
    expect(steps.map(({ state }) => state)).toEqual(states);
  });
});

describe('reportIssueSection', () => {
  it.each([
    ['plates', 'production'],
    ['areaPerPlateM2', 'production'],
    ['declaredAreaM2', 'production'],
    ['dayTotalPlates', 'production'],
    ['materials', 'materials'],
    ['materials[1].material', 'materials'],
    ['declaredMaterialKgTotal', 'materials'],
    ['scrap[0].reason', 'scrap'],
    ['downtimeMin', 'downtime'],
    ['shiftMin', 'downtime'],
    ['status', 'status'],
    ['unknown', undefined],
  ])('routes %s to %s', (path, section) => {
    expect(reportIssueSection(path)).toBe(section);
  });
});

describe('costVariancePresentation', () => {
  it.each([
    [2, { detail: 'Unfavorable', tone: 'unfavorable', prefix: '+' }],
    [-2, { detail: 'Favorable', tone: 'favorable', prefix: '' }],
    [0, { detail: 'On standard', tone: 'neutral', prefix: '' }],
  ])('labels a signed cost difference of %s', (difference, presentation) => {
    expect(costVariancePresentation(dec(difference))).toEqual(presentation);
  });
});
