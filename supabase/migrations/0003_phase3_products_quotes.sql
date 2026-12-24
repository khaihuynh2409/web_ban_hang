-- Giai đoạn 3: Sản phẩm, các size, công thức vật liệu, cấu hình giá vốn & Bảng tính / Báo giá

DO $$ BEGIN
  CREATE TYPE public.recipe_item_role AS ENUM ('material', 'packaging');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  image_url text,
  slug text UNIQUE,
  is_published boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE,
  size_label text NOT NULL,
  wrist_size_cm numeric(6,2),
  selling_price numeric(18,4) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_product_variants_updated_at ON public.product_variants;
CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Định mức vật liệu (Nhân viên xem được định lượng để làm hàng, KHÔNG thấy giá)
CREATE TABLE IF NOT EXISTS public.variant_recipe_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  quantity numeric(18,4) NOT NULL CHECK (quantity > 0),
  item_role public.recipe_item_role NOT NULL DEFAULT 'material',
  UNIQUE(variant_id, material_id, item_role)
);

-- Cấu hình giá vốn theo size (TÁCH RIÊNG - CHỈ CHỦ TRUY CẬP)
CREATE TABLE IF NOT EXISTS public.product_variant_costs (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  labor_minutes numeric(10,2) NOT NULL DEFAULT 0 CHECK (labor_minutes >= 0),
  wastage_rate_override numeric(8,6) CHECK (wastage_rate_override IS NULL OR (wastage_rate_override >= 0 AND wastage_rate_override < 1)),
  target_margin numeric(8,6) NOT NULL DEFAULT 0.55 CHECK (target_margin >= 0 AND target_margin < 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Báo giá từ Bảng tính sản phẩm đã chọn
CREATE TABLE IF NOT EXISTS public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_code text NOT NULL UNIQUE,
  title text NOT NULL,
  customer_name text,
  discount_percent numeric(8,6) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 1),
  discount_fixed numeric(18,4) NOT NULL DEFAULT 0 CHECK (discount_fixed >= 0),
  gross_selling_total numeric(18,4) NOT NULL DEFAULT 0,
  net_selling_total numeric(18,4) NOT NULL DEFAULT 0,
  notes text,
  converted_order_id uuid,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  product_name_snapshot text NOT NULL,
  size_label_snapshot text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_selling_price numeric(18,4) NOT NULL CHECK (unit_selling_price >= 0),
  line_total numeric(18,4) NOT NULL CHECK (line_total >= 0)
);

-- Giá vốn & lời lỗ của báo giá (CHỈ CHỦ TRUY CẬP)
CREATE TABLE IF NOT EXISTS public.quote_cost_snapshots (
  quote_id uuid PRIMARY KEY REFERENCES public.quotes(id) ON DELETE CASCADE,
  total_cost numeric(18,4) NOT NULL DEFAULT 0,
  gross_profit numeric(18,4) NOT NULL DEFAULT 0,
  margin_ratio numeric(10,6)
);

-- Bật RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.variant_recipe_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variant_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_cost_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "products_member_select" ON public.products FOR SELECT USING (public.is_active_member());
CREATE POLICY "products_owner_manage" ON public.products FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "variants_member_select" ON public.product_variants FOR SELECT USING (public.is_active_member());
CREATE POLICY "variants_owner_manage" ON public.product_variants FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "recipe_member_select" ON public.variant_recipe_items FOR SELECT USING (public.is_active_member());
CREATE POLICY "recipe_owner_manage" ON public.variant_recipe_items FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "pvc_owner_only" ON public.product_variant_costs FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "quotes_member_select" ON public.quotes FOR SELECT USING (public.is_active_member());
CREATE POLICY "quotes_member_insert" ON public.quotes FOR INSERT WITH CHECK (public.is_active_member());
CREATE POLICY "quotes_owner_manage" ON public.quotes FOR UPDATE USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "qi_member_select" ON public.quote_items FOR SELECT USING (public.is_active_member());
CREATE POLICY "qi_member_insert" ON public.quote_items FOR INSERT WITH CHECK (public.is_active_member());

CREATE POLICY "qcs_owner_only" ON public.quote_cost_snapshots FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
