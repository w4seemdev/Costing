import { describe, expect, it } from 'vitest';
import { catalogErrorStatus, NO_LOCAL_CATALOG } from '../demo/src/catalogLoading';

describe('local catalog response', () => {
  it('treats an absent optional catalog as a successful empty response', () => {
    const missing = Object.assign(new Error('Invented missing file'), { code: 'ENOENT' });
    expect(catalogErrorStatus(missing)).toBe(204);
    expect(NO_LOCAL_CATALOG).toBe(204);
  });

  it.each([new Error('Invented read error'), { code: 'EACCES' }, null, 'unavailable'])
    ('keeps unexpected read failures distinguishable (%s)', (error) => {
      expect(catalogErrorStatus(error)).toBe(500);
    });
});
