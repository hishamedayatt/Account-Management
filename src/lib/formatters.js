export function getNumberLocale(lang = 'en') {
  return lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US';
}

export function getDateLocale(lang = 'en') {
  return lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB';
}

const latnIntFormatter = new Intl.NumberFormat('en-US', {
  numberingSystem: 'latn',
  maximumFractionDigits: 0,
});

const latnDecimalFormatter = new Intl.NumberFormat('en-US', {
  numberingSystem: 'latn',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const latnGeneralFormatter = new Intl.NumberFormat('en-US', {
  numberingSystem: 'latn',
  maximumFractionDigits: 2,
});

const latnOneDecimalFormatter = new Intl.NumberFormat('en-US', {
  numberingSystem: 'latn',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatInteger(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return latnIntFormatter.format(Math.round(n));
}

export function formatDecimal(value, options) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  if (!options) return latnDecimalFormatter.format(n);
  return new Intl.NumberFormat('en-US', {
    numberingSystem: 'latn',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...options,
  }).format(n);
}

export function formatNumber(value, options) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  if (!options) return latnGeneralFormatter.format(n);
  return new Intl.NumberFormat('en-US', {
    numberingSystem: 'latn',
    ...options,
  }).format(n);
}

export function formatCurrency(value, currency = 'SAR', options) {
  const formatted = formatDecimal(value, options);
  if (formatted === '—') return '—';
  return currency ? `${formatted} ${currency}` : formatted;
}

export function formatPercent(value, decimals = 1) {
  const n = Number(value);
  const safe = Number.isFinite(n) ? n : 0;
  if (decimals === 1) return `${latnOneDecimalFormatter.format(safe)}%`;
  return `${new Intl.NumberFormat('en-US', {
    numberingSystem: 'latn',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe)}%`;
}

export function formatGregorianDate(dateInput, lang = 'en', options = { year: 'numeric', month: 'long', day: 'numeric' }) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getDateLocale(lang), {
    calendar: 'gregory',
    numberingSystem: 'latn',
    ...options,
  }).format(date);
}

export function formatMonthName(dateInput, lang = 'ar', timeZone = 'UTC') {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(getDateLocale(lang), {
    calendar: 'gregory',
    numberingSystem: 'latn',
    month: 'long',
    timeZone,
  }).format(date);
}
