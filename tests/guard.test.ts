import { describe, expect, it } from 'vitest';
import { isIsoDate, need } from '../src/engine/guard';

describe('need', () => {
  it('accepts a satisfied condition', () => {
    expect(() => need(true, 'plates', 'positive')).not.toThrow();
  });

  it('names the path and rule when the condition fails', () => {
    const run = () => need(false, 'plates', 'positive');

    expect(run).toThrow(RangeError);
    expect(run).toThrow(/^plates must be positive$/);
  });
});

describe('isIsoDate', () => {
  it('accepts a date in yyyy-mm-dd format', () => {
    expect(isIsoDate('2026-08-10')).toBe(true);
  });

  it('rejects a date in a different format', () => {
    expect(isIsoDate('10/08/2026')).toBe(false);
  });
});
