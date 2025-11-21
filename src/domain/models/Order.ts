export interface Order {
  id: string;
  customerId: string;
  productId: string;
  qty: number;
  unitPrice: number;
  date: string; // ISO date format (YYYY-MM-DD)
  promoCode: string;
  time: string; // HH:MM format
}
