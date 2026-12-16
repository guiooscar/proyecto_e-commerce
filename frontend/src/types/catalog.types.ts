export interface Category {
  id: string;
  name: string;
  slug: string;
  parent: string | null;
  is_active: boolean;
}

export interface ProductImage {
  id: string;
  product: string;
  variant: string | null;
  image_url: string;
  is_primary: boolean;
  order: number;
}

export interface ProductVariant {
  id: string;
  product: string;
  sku: string;
  size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | "UNICA";
  color: string;
  color_hex: string;
  price: string;
  stock: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  category: string;
  category_name: string;
  name: string;
  slug: string;
  description: string;
  base_price: string;
  is_active: boolean;
  variants: ProductVariant[];
  images: ProductImage[];
  created_at: string;
}

export interface ProductQueryParams {
  category?: string;
  size?: string;
  color?: string;
  min_price?: string;
  max_price?: string;
  in_stock?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
}
