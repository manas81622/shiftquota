import 'reflect-metadata';
import { isRealIsoDate } from './dto';

describe('weekStart calendar validation', () => {
  it('accepts real ISO dates', () => {
    expect(isRealIsoDate('2026-12-14')).toBe(true);
    expect(isRealIsoDate('2028-02-29')).toBe(true);
  });
  it('rejects impossible or malformed dates', () => {
    for (const bad of ['2026-02-30', '2026-13-45', '2026-00-10', '2027-02-29', 'abc', '2026-1-1', 42, undefined]) {
      expect(isRealIsoDate(bad)).toBe(false);
    }
  });
});
