import { Order, Product } from '../models';
import * as Rules from '../constants/BusinessRules';

/**
 * Calculate tax for a customer's orders.
 * Pure function - handles both simple and complex tax scenarios.
 */
export function calculateTax(
  taxableAmount: number,
  orders: Order[],
  products: Record<string, Product>
): number {
  // Check if all products are taxable
  let allTaxable = true;
  for (const order of orders) {
    const product = products[order.productId];
    if (product && product.taxable === false) {
      allTaxable = false;
      break;
    }
  }

  if (allTaxable) {
    // Simple case: apply tax to taxable amount
    return Rules.roundToTwoDecimals(taxableAmount * Rules.TAX_RATE);
  } else {
    // Complex case: calculate tax per line item
    let tax = 0.0;
    for (const order of orders) {
      const product = products[order.productId];
      if (product && product.taxable !== false) {
        const itemTotal = order.qty * (product.price || order.unitPrice);
        tax += itemTotal * Rules.TAX_RATE;
      }
    }
    return Rules.roundToTwoDecimals(tax);
  }
}
