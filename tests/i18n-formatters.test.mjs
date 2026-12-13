import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatCurrency,
  formatDecimal,
  formatGregorianDate,
  formatInteger,
  formatMonthName,
  formatNumber,
  formatPercent,
  getDateLocale,
  getNumberLocale,
} from '../src/lib/formatters.js';

const ARABIC_INDIC_RE = /[\u0660-\u0669\u06F0-\u06F9]/;

test('centralized formatters enforce Western (latn) digits and Gregorian dates in EN and AR', () => {
  assert.equal(getNumberLocale('en'), 'en-US');
  assert.equal(getNumberLocale('ar'), 'ar-SA-u-ca-gregory-nu-latn');
  assert.equal(getDateLocale('en'), 'en-GB');
  assert.equal(getDateLocale('ar'), 'ar-SA-u-ca-gregory-nu-latn');

  assert.equal(formatInteger(1234567.89), '1,234,568');
  assert.equal(formatDecimal(1234567.5), '1,234,567.50');
  assert.equal(formatNumber(1234567.891), '1,234,567.89');
  assert.equal(formatCurrency(98765.4, 'SAR'), '98,765.40 SAR');
  assert.equal(formatPercent(42.36, 1), '42.4%');

  const sampleDate = new Date('2026-12-10T00:00:00Z');
  const enDate = formatGregorianDate(sampleDate, 'en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const arDate = formatGregorianDate(sampleDate, 'ar', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const enShort = formatGregorianDate(sampleDate, 'en', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const arShort = formatGregorianDate(sampleDate, 'ar', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const arMonth = formatMonthName(sampleDate, 'ar', 'UTC');

  for (const out of [enDate, arDate, enShort, arShort, arMonth]) {
    assert.equal(ARABIC_INDIC_RE.test(out), false, `Found Arabic-Indic digit in: ${out}`);
  }
  assert.match(arDate, /2026/);
  assert.match(arDate, /10/);
  assert.match(enDate, /2026/);
  assert.match(enDate, /10/);
  assert.match(arShort, /26/);
});
