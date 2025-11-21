import { Currency, CustomerLevel, ShippingZoneCode } from './Customer';

export interface DiscountBreakdown {
  volumeDiscount: number;
  loyaltyDiscount: number;
  morningBonus: number;
}

export interface CustomerReport {
  customerId: string;
  customerName: string;
  level: CustomerLevel;
  zone: ShippingZoneCode;
  currency: Currency;
  subtotal: number;
  totalDiscount: number;
  discountBreakdown: DiscountBreakdown;
  tax: number;
  shipping: number;
  handling: number;
  weight: number;
  itemCount: number;
  total: number;
  loyaltyPoints: number;
}

export interface ReportSummary {
  grandTotal: number;
  totalTaxCollected: number;
}
