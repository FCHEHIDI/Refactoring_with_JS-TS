import { CustomerReport, ReportSummary } from '../domain/models';

/**
 * Format a single customer report into text output.
 * Pure function - no side effects.
 */
export function formatCustomerReport(report: CustomerReport): string {
  const lines: string[] = [];

  lines.push(`Customer: ${report.customerName} (${report.customerId})`);
  lines.push(`Level: ${report.level} | Zone: ${report.zone} | Currency: ${report.currency}`);
  lines.push(`Subtotal: ${report.subtotal.toFixed(2)}`);
  lines.push(`Discount: ${report.totalDiscount.toFixed(2)}`);
  lines.push(`  - Volume discount: ${report.discountBreakdown.volumeDiscount.toFixed(2)}`);
  lines.push(`  - Loyalty discount: ${report.discountBreakdown.loyaltyDiscount.toFixed(2)}`);

  if (report.discountBreakdown.morningBonus > 0) {
    lines.push(`  - Morning bonus: ${report.discountBreakdown.morningBonus.toFixed(2)}`);
  }

  lines.push(`Tax: ${report.tax.toFixed(2)}`);
  lines.push(`Shipping (${report.zone}, ${report.weight.toFixed(1)}kg): ${report.shipping.toFixed(2)}`);

  if (report.handling > 0) {
    lines.push(`Handling (${report.itemCount} items): ${report.handling.toFixed(2)}`);
  }

  lines.push(`Total: ${report.total.toFixed(2)} ${report.currency}`);
  lines.push(`Loyalty Points: ${Math.floor(report.loyaltyPoints)}`);
  lines.push('');

  return lines.join('\n');
}

/**
 * Format the complete report with all customers and summary.
 * Pure function - aggregates formatted customer reports.
 */
export function formatFullReport(
  customerReports: CustomerReport[],
  summary: ReportSummary
): string {
  const lines: string[] = [];

  // Format each customer report
  for (const report of customerReports) {
    lines.push(formatCustomerReport(report));
  }

  // Add summary
  lines.push(`Grand Total: ${summary.grandTotal.toFixed(2)} EUR`);
  lines.push(`Total Tax Collected: ${summary.totalTaxCollected.toFixed(2)} EUR`);

  return lines.join('\n');
}

/**
 * Format customer reports as JSON for export.
 * Pure function - transforms to JSON structure.
 */
export function formatJsonExport(customerReports: CustomerReport[]): any[] {
  return customerReports.map((report) => ({
    customer_id: report.customerId,
    name: report.customerName,
    total: report.total,
    currency: report.currency,
    loyalty_points: Math.floor(report.loyaltyPoints),
  }));
}
