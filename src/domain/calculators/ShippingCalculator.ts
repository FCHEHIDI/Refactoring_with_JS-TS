import { ShippingZone } from '../models';
import * as Rules from '../constants/BusinessRules';

/**
 * Calculate shipping cost based on subtotal, weight, and zone.
 * Pure function with complex logic extracted from legacy code.
 */
export function calculateShipping(
  subtotal: number,
  weight: number,
  zone: string,
  shippingZones: Record<string, ShippingZone>
): number {
  let shipping = 0.0;

  if (subtotal < Rules.FREE_SHIPPING_THRESHOLD) {
    // Get zone configuration with fallback
    const shipZone = shippingZones[zone] || {
      base: Rules.BASE_SHIPPING_COST,
      perKg: Rules.WEIGHT_PER_KG_COST,
    };

    const baseShip = shipZone.base;

    // Weight-based calculation
    if (weight > Rules.HEAVY_WEIGHT_THRESHOLD) {
      shipping = baseShip + (weight - Rules.HEAVY_WEIGHT_THRESHOLD) * shipZone.perKg;
    } else if (weight > Rules.MEDIUM_WEIGHT_THRESHOLD) {
      // Hidden intermediate tier
      shipping = baseShip + (weight - Rules.MEDIUM_WEIGHT_THRESHOLD) * Rules.MEDIUM_WEIGHT_RATE;
    } else {
      shipping = baseShip;
    }

    // Remote zone surcharge
    if (Rules.REMOTE_ZONES.includes(zone)) {
      shipping = shipping * Rules.REMOTE_ZONE_MULTIPLIER;
    }
  } else {
    // Free shipping, but handling fee for very heavy packages
    if (weight > Rules.VERY_HEAVY_WEIGHT_THRESHOLD) {
      shipping = (weight - Rules.VERY_HEAVY_WEIGHT_THRESHOLD) * Rules.HANDLING_FEE_WEIGHT_RATE;
    }
  }

  return shipping;
}

/**
 * Calculate handling fee based on number of items.
 * Pure function - simple tiered logic.
 */
export function calculateHandlingFee(itemCount: number): number {
  let handling = 0.0;

  if (itemCount > Rules.HANDLING_FEE_THRESHOLD_1) {
    handling = Rules.HANDLING_FEE_AMOUNT;
  }
  if (itemCount > Rules.HANDLING_FEE_THRESHOLD_2) {
    handling = Rules.HANDLING_FEE_AMOUNT_DOUBLED;
  }

  return handling;
}
