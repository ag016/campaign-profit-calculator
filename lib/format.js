/** Money parsing and formatting. Pure functions, no DOM, no I/O. */

const SUFFIXES = [
  { suffix: 'bn', multiplier: 1_000_000_000 },
  { suffix: 'mn', multiplier: 1_000_000 },
  { suffix: 'k', multiplier: 1_000 },
  { suffix: 'm', multiplier: 1_000_000 },
  { suffix: 'b', multiplier: 1_000_000_000 },
];

/**
 * Parse an amount a human typed.
 *
 * Accepts currency symbols, commas, spaces and the shorthand people actually
 * use: "50k", "1.2m", "2b". Returns NaN when the input is not a number.
 */
export function parseAmount(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  if (typeof raw !== 'string') return NaN;

  let text = raw.trim().toLowerCase();
  if (!text) return NaN;

  // Drop currency symbols, thousands separators and whitespace.
  text = text.replace(/[$€£,\s_]/g, '');
  if (!text) return NaN;

  let multiplier = 1;
  for (const { suffix, multiplier: factor } of SUFFIXES) {
    if (text.endsWith(suffix)) {
      text = text.slice(0, -suffix.length);
      multiplier = factor;
      break;
    }
  }

  if (!/^\d*\.?\d+$/.test(text)) return NaN;
  const value = Number.parseFloat(text) * multiplier;
  return Number.isFinite(value) ? value : NaN;
}

/** Parse a percentage typed as "35", "35%" or "0.35". */
export function parsePercent(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return NaN;
    return raw > 1 ? raw / 100 : raw;
  }
  if (typeof raw !== 'string') return NaN;
  const text = raw.trim().replace(/%/g, '');
  if (!/^\d*\.?\d+$/.test(text)) return NaN;
  return Number.parseFloat(text) / 100;
}

/** Format an integer amount with the user's locale, no decimals. */
export function formatMoney(value, { locale = 'en-CA', currency = 'CAD' } = {}) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

/** Short form for headlines: $12K / $1.2M / $2B. */
export function formatCompact(value, { symbol = '$' } = {}) {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  const units = [
    { limit: 1_000_000_000, suffix: 'B' },
    { limit: 1_000_000, suffix: 'M' },
    { limit: 1_000, suffix: 'K' },
  ];
  const unit = units.find((u) => abs >= u.limit);
  if (!unit) return `${sign}${symbol}${Math.round(abs)}`;
  const scaled = abs / unit.limit;
  return `${sign}${symbol}${trimZero(scaled, scaled >= 100 ? 0 : 1)}${unit.suffix}`;
}

function trimZero(value, digits) {
  const fixed = value.toFixed(digits);
  return fixed.endsWith('.0') ? fixed.slice(0, -2) : fixed;
}

/** 0.0234 -> "2.3%". Keeps small values readable instead of rounding to 0%. */
export function formatPercent(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
  const pct = value * 100;
  const adaptive = pct !== 0 && Math.abs(pct) < 0.1 ? 2 : digits;
  return `${pct.toFixed(adaptive).replace(/\.0+$/, '')}%`;
}

/** 2.35 -> "2.35x". */
export function formatMultiple(value, digits = 2) {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(digits).replace(/\.?0+$/, '')}x`;
}
