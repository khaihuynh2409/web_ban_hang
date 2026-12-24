export type UserRole = 'owner' | 'staff';

export type MaterialCategory =
  | 'hat'
  | 'da'
  | 'day'
  | 'charm'
  | 'phu_kien'
  | 'bao_bi'
  | 'khac';

export const MATERIAL_CATEGORY_LABELS: Record<MaterialCategory, string> = {
  hat: 'Hạt',
  da: 'Đá',
  day: 'Dây',
  charm: 'Charm',
  phu_kien: 'Phụ kiện',
  bao_bi: 'Bao bì',
  khac: 'Khác',
};

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShopSettings {
  id: number;
  shop_name: string;
  default_wastage_rate: number;
  hourly_labor_rate: number;
  min_margin_alert: number;
  updated_at: string;
}

export interface Material {
  id: string;
  code: string;
  name: string;
  category: MaterialCategory;
  size_spec: string | null;
  color: string | null;
  stock_unit: string;
  image_url: string | null;
  min_stock_alert: number;
  current_stock: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MaterialCost {
  material_id: string;
  avg_cost: number;
  last_import_price: number;
  updated_at: string;
}

export interface MaterialWithOptionalCost extends Material {
  material_costs?: Pick<MaterialCost, 'avg_cost' | 'last_import_price' | 'updated_at'> | null;
}

export interface Supplier {
  id: string;
  code: string | null;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupplierPriceHistory {
  id: string;
  supplier_id: string;
  material_id: string;
  unit_price: number;
  effective_unit_price: number;
  purchase_unit: string;
  conversion_factor: number;
  recorded_at: string;
  notes: string | null;
}
