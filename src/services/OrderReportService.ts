import { promises as fs } from 'fs';
import { join } from 'path';
import { CsvParser, ParsedData } from '../infrastructure/CsvParser';
import { CustomerReport, Order, ReportSummary } from '../domain/models';
import {
  calculateOrderLine,
  calculateLoyaltyPoints,
  calculateVolumeDiscount,
  calculateLoyaltyDiscount,
  applyDiscountCap,
  calculateTax,
  calculateShipping,
  calculateHandlingFee,
  applyCurrencyConversion,
  getCurrencyRate,
} from '../domain/calculators';
import { formatFullReport, formatJsonExport } from '../presentation/ReportFormatter';
import * as Rules from '../domain/constants/BusinessRules';

/**
 * Main service orchestrating the entire report generation flow.
 * Implements async/await pattern for non-blocking I/O.
 */
export class OrderReportService {
  constructor(private dataDir: string) {}

  /**
   * Generate the complete order report (async version of legacy run()).
   * 
   * Flow:
   * 1. Load all CSV files in parallel (Promise.all)
   * 2. Parse all data
   * 3. Group orders by customer
   * 4. Calculate reports for each customer (preserving sort order)
   * 5. Format output
   * 6. Write JSON export
   * 
   * @returns The formatted report string
   */
  async generateReport(): Promise<string> {
    // Phase 1: Parallel I/O (5x faster than sequential)
    const rawData = await CsvParser.loadAllFiles(this.dataDir);

    // Phase 2: Parse all data
    const data = await CsvParser.parseAll(rawData);

    // Phase 3: Calculate loyalty points for all customers
    const loyaltyPointsByCustomer = this.calculateLoyaltyPointsByCustomer(data);

    // Phase 4: Group orders by customer and calculate totals
    const customerTotals = this.groupOrdersByCustomer(data, loyaltyPointsByCustomer);

    // Phase 5: Calculate customer reports (sorted by ID for consistency)
    const sortedCustomerIds = Object.keys(customerTotals).sort();
    const customerReports: CustomerReport[] = [];
    let grandTotal = 0.0;
    let totalTaxCollected = 0.0;

    for (const customerId of sortedCustomerIds) {
      const report = this.calculateCustomerReport(
        customerId,
        customerTotals[customerId],
        data,
        loyaltyPointsByCustomer[customerId] || 0
      );

      customerReports.push(report);
      grandTotal += report.total;
      totalTaxCollected += report.tax * getCurrencyRate(report.currency);
    }

    const summary: ReportSummary = {
      grandTotal: Rules.roundToTwoDecimals(grandTotal),
      totalTaxCollected: Rules.roundToTwoDecimals(totalTaxCollected),
    };

    // Phase 6: Format output
    const reportText = formatFullReport(customerReports, summary);

    // Phase 7: Write JSON export (side effect, like legacy)
    await this.writeJsonExport(customerReports);

    return reportText;
  }

  /**
   * Calculate loyalty points for each customer.
   */
  private calculateLoyaltyPointsByCustomer(data: ParsedData): Record<string, number> {
    const pointsByCustomer: Record<string, number> = {};

    for (const order of data.orders) {
      if (!pointsByCustomer[order.customerId]) {
        pointsByCustomer[order.customerId] = 0;
      }
      pointsByCustomer[order.customerId] += calculateLoyaltyPoints([order]);
    }

    return pointsByCustomer;
  }

  /**
   * Group orders by customer and calculate line totals.
   */
  private groupOrdersByCustomer(
    data: ParsedData,
    loyaltyPoints: Record<string, number>
  ): Record<string, CustomerOrderGroup> {
    const groups: Record<string, CustomerOrderGroup> = {};

    for (const order of data.orders) {
      const customerId = order.customerId;
      const product = data.products[order.productId];
      const promotion = data.promotions[order.promoCode];

      const lineCalc = calculateOrderLine(order, product, promotion);

      if (!groups[customerId]) {
        groups[customerId] = {
          orders: [],
          subtotal: 0,
          weight: 0,
          morningBonus: 0,
        };
      }

      groups[customerId].orders.push(order);
      groups[customerId].subtotal += lineCalc.lineTotal;
      groups[customerId].weight += (product?.weight || 1.0) * order.qty;
      groups[customerId].morningBonus += lineCalc.morningBonus;
    }

    return groups;
  }

  /**
   * Calculate complete report for a single customer.
   */
  private calculateCustomerReport(
    customerId: string,
    group: CustomerOrderGroup,
    data: ParsedData,
    loyaltyPoints: number
  ): CustomerReport {
    const customer = data.customers[customerId] || {
      id: customerId,
      name: 'Unknown',
      level: 'BASIC' as any,
      shippingZone: 'ZONE1' as any,
      currency: 'EUR' as any,
    };

    const firstOrderDate = group.orders[0]?.date || '';

    // Calculate discounts
    const volumeDiscount = calculateVolumeDiscount(
      group.subtotal,
      customer.level,
      firstOrderDate
    );
    const loyaltyDiscount = calculateLoyaltyDiscount(loyaltyPoints);
    const discounts = applyDiscountCap(volumeDiscount, loyaltyDiscount);

    // Calculate taxable amount
    const taxableAmount = group.subtotal - discounts.totalDiscount;

    // Calculate tax
    const tax = calculateTax(taxableAmount, group.orders, data.products);

    // Calculate shipping
    const shipping = calculateShipping(
      group.subtotal,
      group.weight,
      customer.shippingZone,
      data.shippingZones
    );

    // Calculate handling fee
    const handling = calculateHandlingFee(group.orders.length);

    // Apply currency conversion
    const currencyRate = getCurrencyRate(customer.currency);
    const total = Rules.roundToTwoDecimals(
      (taxableAmount + tax + shipping + handling) * currencyRate
    );

    return {
      customerId: customer.id,
      customerName: customer.name,
      level: customer.level,
      zone: customer.shippingZone,
      currency: customer.currency,
      subtotal: group.subtotal,
      totalDiscount: discounts.totalDiscount,
      discountBreakdown: {
        volumeDiscount: discounts.volumeDiscount,
        loyaltyDiscount: discounts.loyaltyDiscount,
        morningBonus: group.morningBonus,
      },
      tax: tax * currencyRate,
      shipping,
      handling,
      weight: group.weight,
      itemCount: group.orders.length,
      total,
      loyaltyPoints,
    };
  }

  /**
   * Write JSON export to file (async side effect, like legacy).
   */
  private async writeJsonExport(customerReports: CustomerReport[]): Promise<void> {
    const jsonData = formatJsonExport(customerReports);
    const outputPath = join(this.dataDir, '..', 'output.json');
    await fs.writeFile(outputPath, JSON.stringify(jsonData, null, 2));
  }
}

interface CustomerOrderGroup {
  orders: Order[];
  subtotal: number;
  weight: number;
  morningBonus: number;
}
