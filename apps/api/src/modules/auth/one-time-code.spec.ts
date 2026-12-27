import { codeAt, createSecret, findStep } from './one-time-code';

// The secret of the examples in RFC 6238, "12345678901234567890", as an app shows it.
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const STEP = 30_000;

describe('one-time codes', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
    [20000000000, '353130'],
  ])('gives the code of the standard after %i seconds', (seconds, code) => {
    expect(codeAt(SECRET, Math.floor(seconds / 30))).toBe(code);
  });

  it('accepts the code before, now and next, because clocks differ a little', () => {
    const now = 50_000_000 * STEP;
    const steps = [-2, -1, 0, 1, 2].map((away) => findStep(SECRET, codeAt(SECRET, 50_000_000 + away), now));
    expect(steps).toEqual([null, 49_999_999, 50_000_000, 50_000_001, null]);
  });

  it('makes a new secret each time, which an app can read', () => {
    const [first, second] = [createSecret(), createSecret()];
    expect(first).toMatch(/^[A-Z2-7]{32}$/);
    expect(first).not.toBe(second);
  });
});
