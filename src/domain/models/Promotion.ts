export type PromotionType = 'PERCENTAGE' | 'FIXED';

export interface Promotion {
  code: string;
  type: PromotionType;
  value: string; // String as it comes from CSV
  active: boolean;
}
