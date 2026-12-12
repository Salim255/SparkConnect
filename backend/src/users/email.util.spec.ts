import { normalizeEmail, normalizeName } from './email.util';

describe('normalization helpers', () => {
  it('normalizes email addresses to a canonical form', () => {
    expect(normalizeEmail('  Ava.Sterling@Example.TEST ')).toBe('ava.sterling@example.test');
  });

  it('trims and collapses whitespace in names', () => {
    expect(normalizeName('  Mary   Ann  ')).toBe('Mary Ann');
  });
});
