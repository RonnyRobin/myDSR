import { describe, expect, it } from 'vitest';
import { formatKrwInput, parseKrwInput } from '../format';

describe('KRW input formatting', () => {
  it('formats integers with thousands separators', () => {
    expect(formatKrwInput(12_000_000)).toBe('12,000,000');
    expect(formatKrwInput(0)).toBe('0');
  });

  it('parses comma-separated text back to a number', () => {
    expect(parseKrwInput('12,000,000')).toBe(12_000_000);
    expect(parseKrwInput(' 1,2a3 ')).toBe(123);
  });

  it('returns null for empty or digit-free input', () => {
    expect(parseKrwInput('')).toBeNull();
    expect(parseKrwInput(',,')).toBeNull();
  });
});
