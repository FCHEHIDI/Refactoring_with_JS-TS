import { CustomerLevel } from '../models';
import * as Rules from '../constants/BusinessRules';

export interface DiscountCalculation {
  volumeDiscount: number;
  loyaltyDiscount: number;
  totalDiscount: number;
}

/**
 * Calculate volume discount based on subtotal.
 * BUG PRESERVATION: Discounts overwrite each other instead of accumulating.
 * This is the legacy behavior that must be preserved for golden master.
 */
export function calculateVolumeDiscount(
  subtotal: number,
  customerLevel: CustomerLevel,
  firstOrderDate: string
): number {
  let discount = 0.0;

  // Tiered discounts (BUG: each tier overwrites the previous one)
  if (subtotal > Rules.DISCOUNT_TIER_1_THRESHOLD) {
    discount = subtotal * Rules.DISCOUNT_TIER_1_RATE;
  }
  if (subtotal > Rules.DISCOUNT_TIER_2_THRESHOLD) {
    discount = subtotal * Rules.DISCOUNT_TIER_2_RATE; // Overwrites!
  }
  if (subtotal > Rules.DISCOUNT_TIER_3_THRESHOLD) {
    discount = subtotal * Rules.DISCOUNT_TIER_3_RATE; // Overwrites!
  }
  if (subtotal > Rules.DISCOUNT_TIER_4_THRESHOLD && customerLevel === 'PREMIUM') {
    discount = subtotal * Rules.DISCOUNT_TIER_4_RATE; // Overwrites!
  }

  // Weekend bonus (hidden rule)
  const dayOfWeek = firstOrderDate ? new Date(firstOrderDate).getDay() : 0;
  if (
    dayOfWeek === Rules.SUNDAY_DAY_OF_WEEK ||
    dayOfWeek === Rules.SATURDAY_DAY_OF_WEEK
  ) {
    discount = discount * Rules.WEEKEND_BONUS_MULTIPLIER;
  }

  return discount;
}

/**
 * Calculate loyalty discount based on accumulated points.
 */
export function calculateLoyaltyDiscount(loyaltyPoints: number): number {
  let discount = 0.0;

  // Tiered loyalty discounts
  if (loyaltyPoints > Rules.LOYALTY_DISCOUNT_TIER_1_THRESHOLD) {
    discount = Math.min(
      loyaltyPoints * Rules.LOYALTY_DISCOUNT_TIER_1_RATE,
      Rules.LOYALTY_DISCOUNT_TIER_1_MAX
    );
  }
  if (loyaltyPoints > Rules.LOYALTY_DISCOUNT_TIER_2_THRESHOLD) {
    discount = Math.min(
      loyaltyPoints * Rules.LOYALTY_DISCOUNT_TIER_2_RATE,
      Rules.LOYALTY_DISCOUNT_TIER_2_MAX
    );
  }

  return discount;
}

/**
 * Apply maximum discount cap and proportional adjustment if exceeded.
 * This is a hidden rule that caps total discounts at 200 EUR.
 */
export function applyDiscountCap(
  volumeDiscount: number,
  loyaltyDiscount: number
): DiscountCalculation {
  let totalDiscount = volumeDiscount + loyaltyDiscount;

  // Apply cap and adjust proportionally (hidden rule)
  if (totalDiscount > Rules.MAX_TOTAL_DISCOUNT) {
    const ratio = Rules.MAX_TOTAL_DISCOUNT / totalDiscount;
    volumeDiscount = volumeDiscount * ratio;
    loyaltyDiscount = loyaltyDiscount * ratio;
    totalDiscount = Rules.MAX_TOTAL_DISCOUNT;
  }

  return {
    volumeDiscount,
    loyaltyDiscount,
    totalDiscount,
  };
}
