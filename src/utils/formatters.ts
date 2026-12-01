import { CurrencyInfo } from '../types/retail';

export const DEFAULT_NO_CURRENCY: CurrencyInfo = {
  symbol: null,
  code: null,
  source: 'No currency symbol specified in uploaded file',
};

export function formatMonetary(
  value: number | null | undefined,
  currency: CurrencyInfo = DEFAULT_NO_CURRENCY,
  decimals = 0
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A';

  const absFormatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(value));

  const sign = value < 0 ? '-' : '';
  if (currency.symbol) {
    return `${sign}${currency.symbol}${absFormatted}`;
  }
  if (currency.code) {
    return `${sign}${currency.code} ${absFormatted}`;
  }
  return `${sign}${absFormatted}`;
}

export function formatCompactMonetary(
  value: number | null | undefined,
  currency: CurrencyInfo = DEFAULT_NO_CURRENCY
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const prefix = currency.symbol ? currency.symbol : currency.code ? `${currency.code} ` : '';

  if (abs >= 1_000_000) {
    return `${sign}${prefix}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${prefix}${(abs / 1_000).toFixed(1)}K`;
  }
  return formatMonetary(value, currency, 0);
}

export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A';
  return `${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'N/A';
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}
