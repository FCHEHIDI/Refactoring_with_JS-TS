import * as Rules from '../constants/BusinessRules';

/**
 * Apply currency conversion to a monetary amount.
 * Pure function - converts based on fixed rates.
 */
export function applyCurrencyConversion(amount: number, currency: string): number {
  const rate = Rules.CURRENCY_RATES[currency] || 1.0;
  return Rules.roundToTwoDecimals(amount * rate);
}

/**
 * Get currency rate for display purposes.
 */
export function getCurrencyRate(currency: string): number {
  return Rules.CURRENCY_RATES[currency] || 1.0;
}
