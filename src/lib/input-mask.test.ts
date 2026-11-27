import {
  formatAmountDisplay,
  formatPhoneDisplay,
  normalizeAmountStorage,
  normalizePhoneStorage,
  parseAmountInput,
  parseAmountToNumber,
  parsePhoneInput,
} from '@/lib/input-mask';

describe('input-mask', () => {
  describe('phone', () => {
    it('formats display', () => {
      expect(formatPhoneDisplay('081234567890')).toContain('+62');
      expect(formatPhoneDisplay('+6281234567890')).toMatch(/812/);
    });

    it('normalizes storage', () => {
      expect(parsePhoneInput('0812 3456 7890')).toBe('+6281234567890');
    });
  });

  describe('amount', () => {
    it('formats ID thousands', () => {
      expect(formatAmountDisplay('1234567.89')).toBe('1.234.567,89');
    });

    it('parses display input', () => {
      expect(parseAmountInput('1.234.567,5', 2)).toBe('1234567.5');
    });

    it('parseAmountToNumber', () => {
      expect(parseAmountToNumber('1.234.000')).toBe(1234000);
    });

    it('normalize from number', () => {
      expect(normalizeAmountStorage(5000)).toBe('5000');
    });
  });
});
