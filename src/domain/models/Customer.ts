export type CustomerLevel = 'BASIC' | 'PREMIUM';
export type Currency = 'EUR' | 'USD' | 'GBP';
export type ShippingZoneCode = 'ZONE1' | 'ZONE2' | 'ZONE3' | 'ZONE4';

export interface Customer {
  id: string;
  name: string;
  level: CustomerLevel;
  shippingZone: ShippingZoneCode;
  currency: Currency;
}
