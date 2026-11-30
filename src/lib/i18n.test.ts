import { describe, expect, it } from 'vitest';
import { ar, en } from './i18n';
import { formatMoney } from './format';

describe('translations', () => {
  it('has the same keys in English and Arabic', () => {
    const enKeys = Object.keys(en).sort();
    const arKeys = Object.keys(ar).sort();
    expect(arKeys).toEqual(enKeys);
  });

  it('has no empty strings', () => {
    for (const [key, value] of Object.entries({ ...en, ...ar })) {
      expect(value.trim(), key).not.toBe('');
    }
  });

  it('keeps the same placeholders in both languages', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const a = (en[key].match(/\{\w+\}/g) || []).sort();
      const b = (ar[key].match(/\{\w+\}/g) || []).sort();
      expect(b, key).toEqual(a);
    }
  });
});

describe('formatMoney', () => {
  it('formats in the configured currency', () => {
    expect(formatMoney(1250, 'en')).toMatch(/1,250/);
    expect(formatMoney(1250, 'en')).toMatch(/E£|EGP/);
  });
});
