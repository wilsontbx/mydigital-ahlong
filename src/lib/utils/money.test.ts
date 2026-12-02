import { describe, expect, it } from 'vitest';
import { allocate, amountStep, currencyDigits, roundMoney, toMajor, toMinor } from './money';

describe('currencyDigits', () => {
  it('uses each currency’s own decimals (ISO 4217)', () => {
    expect(currencyDigits('MYR')).toBe(2);
    expect(currencyDigits('SGD')).toBe(2);
    expect(currencyDigits('JPY')).toBe(0);
    expect(currencyDigits('KRW')).toBe(0);
    expect(currencyDigits('VND')).toBe(0);
    expect(currencyDigits('KWD')).toBe(3);
  });

  it('keeps the decimals fixed for every currency the app offers', async () => {
    // Stored amounts depend on this table, so it's pinned here rather than compared with Intl:
    // Intl's data changes between runtimes (newer CLDR says IDR has 0 decimals, older says 2),
    // and amounts already saved must keep meaning the same thing.
    const expected: Record<string, number> = {
      MYR: 2, USD: 2, SGD: 2, THB: 2, IDR: 2, EUR: 2, GBP: 2, JPY: 0,
      KRW: 0, AUD: 2, CNY: 2, TWD: 2, PHP: 2, VND: 0, INR: 2, HKD: 2,
    };
    const { POPULAR_CURRENCIES } = await import('./currencies');
    for (const { code } of POPULAR_CURRENCIES) {
      expect(expected[code], `${code} needs an entry here — check ISO 4217`).toBeDefined();
      expect(currencyDigits(code), code).toBe(expected[code]);
    }
  });
});

describe('minor units', () => {
  it('converts both ways per currency', () => {
    expect(toMinor(9.3, 'SGD')).toBe(930);
    expect(toMinor(920, 'JPY')).toBe(920);
    expect(toMinor(1.25, 'KWD')).toBe(1250);
    expect(toMajor(930, 'SGD')).toBe(9.3);
    expect(toMajor(920, 'JPY')).toBe(920);
  });

  it('avoids floating-point drift', () => {
    expect(toMinor(0.1 + 0.2, 'MYR')).toBe(30);
    expect(roundMoney(0.1 + 0.2, 'MYR')).toBe(0.3);
  });

  it('steps inputs by the smallest unit', () => {
    expect(amountStep('JPY')).toBe('1');
    expect(amountStep('MYR')).toBe('0.01');
    expect(amountStep('KWD')).toBe('0.001');
  });
});

describe('allocate', () => {
  it('splits a total into integers that add up exactly', () => {
    expect(allocate(100, { a: 1, b: 1, c: 1 })).toEqual({ a: 34, b: 33, c: 33 });
    const parts = allocate(11369, { a: 1, b: 1, c: 1 });
    expect(Object.values(parts).reduce((s, v) => s + v, 0)).toBe(11369);
  });

  it('follows the weights and ignores zero weights', () => {
    expect(allocate(1000, { a: 7, b: 3 })).toEqual({ a: 700, b: 300 });
    expect(allocate(500, { a: 1, b: 0 })).toEqual({ a: 500 });
  });

  it('returns nothing when there is no one to split with', () => {
    expect(allocate(100, {})).toEqual({});
  });
});
