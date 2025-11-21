import { Order, Product, Promotion } from '../models';
import * as Rules from '../constants/BusinessRules';

export interface LineCalculation {
  basePrice: number;
  lineTotal: number;
  morningBonus: number;
}

/**
 * Calculate a single order line with promotions and morning bonus.
 * Pure function - no side effects.
 */
export function calculateOrderLine(
  order: Order,
  product: Product | undefined,
  promotion: Promotion | undefined
): LineCalculation {
  // Use product price or fallback to order unit price (legacy behavior)
  const basePrice = product?.price !== undefined ? product.price : order.unitPrice;

  let discountRate = 0;
  let fixedDiscount = 0;

  // Apply promotion if active
  if (promotion && promotion.active) {
    if (promotion.type === 'PERCENTAGE') {
      discountRate = parseFloat(promotion.value) / 100;
    } else if (promotion.type === 'FIXED') {
      // BUG: Legacy applies fixed discount per quantity (intentional preservation)
      fixedDiscount = parseFloat(promotion.value);
    }
  }

  // Calculate line total with promo
  let lineTotal = order.qty * basePrice * (1 - discountRate) - fixedDiscount * order.qty;

  // Morning bonus (hidden rule)
  const hour = parseInt(order.time.split(':')[0]);
  let morningBonus = 0;
  if (hour < Rules.MORNING_HOUR_CUTOFF) {
    morningBonus = lineTotal * Rules.MORNING_BONUS_RATE;
  }
  lineTotal = lineTotal - morningBonus;

  return {
    basePrice,
    lineTotal,
    morningBonus,
  };
}

/**
 * Calculate loyalty points for orders.
 * Pure function - aggregates points across all orders.
 */
export function calculateLoyaltyPoints(orders: Order[]): number {
  return orders.reduce((total, order) => {
    return total + order.qty * order.unitPrice * Rules.LOYALTY_POINTS_RATIO;
  }, 0);
}
