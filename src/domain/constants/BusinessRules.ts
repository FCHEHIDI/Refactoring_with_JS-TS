/**
 * Business rules and constants for the order report system.
 * All magic numbers from legacy code are extracted here with explicit names.
 */

// Tax Configuration
export const TAX_RATE = 0.2; // 20% VAT

// Shipping Configuration
export const FREE_SHIPPING_THRESHOLD = 50; // EUR
export const BASE_SHIPPING_COST = 5.0; // EUR
export const WEIGHT_PER_KG_COST = 0.5; // EUR

// Weight Thresholds for Shipping Calculation
export const HEAVY_WEIGHT_THRESHOLD = 10; // kg
export const MEDIUM_WEIGHT_THRESHOLD = 5; // kg
export const VERY_HEAVY_WEIGHT_THRESHOLD = 20; // kg
export const MEDIUM_WEIGHT_RATE = 0.3; // EUR per kg
export const HANDLING_FEE_WEIGHT_RATE = 0.25; // EUR per kg above 20kg

// Remote Zone Shipping Multiplier
export const REMOTE_ZONE_MULTIPLIER = 1.2; // 20% surcharge for ZONE3/ZONE4
export const REMOTE_ZONES = ['ZONE3', 'ZONE4'];

// Volume Discount Tiers (NOTE: Legacy bug - these overwrite each other)
export const DISCOUNT_TIER_1_THRESHOLD = 50; // EUR
export const DISCOUNT_TIER_1_RATE = 0.05; // 5%

export const DISCOUNT_TIER_2_THRESHOLD = 100; // EUR
export const DISCOUNT_TIER_2_RATE = 0.10; // 10%

export const DISCOUNT_TIER_3_THRESHOLD = 500; // EUR
export const DISCOUNT_TIER_3_RATE = 0.15; // 15%

export const DISCOUNT_TIER_4_THRESHOLD = 1000; // EUR
export const DISCOUNT_TIER_4_RATE = 0.20; // 20% (PREMIUM only)

// Loyalty Program
export const LOYALTY_POINTS_RATIO = 0.01; // 1% of order value
export const LOYALTY_DISCOUNT_TIER_1_THRESHOLD = 100; // points
export const LOYALTY_DISCOUNT_TIER_1_RATE = 0.1; // 10% of points
export const LOYALTY_DISCOUNT_TIER_1_MAX = 50.0; // EUR

export const LOYALTY_DISCOUNT_TIER_2_THRESHOLD = 500; // points
export const LOYALTY_DISCOUNT_TIER_2_RATE = 0.15; // 15% of points
export const LOYALTY_DISCOUNT_TIER_2_MAX = 100.0; // EUR

// Maximum Total Discount Cap
export const MAX_TOTAL_DISCOUNT = 200; // EUR

// Morning Bonus (hidden rule)
export const MORNING_HOUR_CUTOFF = 10; // Before 10:00 AM
export const MORNING_BONUS_RATE = 0.03; // 3% discount

// Weekend Bonus (hidden rule)
export const WEEKEND_BONUS_MULTIPLIER = 1.05; // 5% bonus on discount
export const SATURDAY_DAY_OF_WEEK = 6;
export const SUNDAY_DAY_OF_WEEK = 0;

// Handling Fee Configuration
export const HANDLING_FEE_THRESHOLD_1 = 10; // items
export const HANDLING_FEE_AMOUNT = 2.5; // EUR
export const HANDLING_FEE_THRESHOLD_2 = 20; // items
export const HANDLING_FEE_AMOUNT_DOUBLED = 5.0; // EUR

// Currency Conversion Rates
export const CURRENCY_RATES: Record<string, number> = {
  EUR: 1.0,
  USD: 1.1,
  GBP: 0.85,
};

// Precision for Monetary Calculations
export const DECIMAL_PRECISION = 2;
export const ROUNDING_MULTIPLIER = 100; // For 2 decimal places

/**
 * Helper function to round to 2 decimal places (legacy behavior)
 */
export function roundToTwoDecimals(value: number): number {
  return Math.round(value * ROUNDING_MULTIPLIER) / ROUNDING_MULTIPLIER;
}
