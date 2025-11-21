export type ProductCategory = 'Electronics' | 'Furniture' | 'Stationery' | 'Accessories';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  weight: number; // in kg
  taxable: boolean;
}
