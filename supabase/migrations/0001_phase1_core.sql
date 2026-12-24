-- Giai đoạn 1: Khung phân quyền, hồ sơ người dùng, cài đặt shop, vật liệu, nhà cung cấp
-- Chạy trên Supabase PostgreSQL

-- 1. Kiểu dữ liệu Enum
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('owner', 'staff');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.material_category AS ENUM (
    'hat',
    'da',
    'day',
    'charm',
    'phu_kien',
    'bao_bi',
    'khac'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Bảng hồ sơ người dùng (gắn với auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role public.user_role NOT NULL DEFAULT 'staff',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Hàm hỗ trợ phân quyền (SECURITY DEFINER để tránh đệ quy RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'owner', false);
$$;

CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('owner', 'staff'), false);
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Bảng cài đặt shop (chỉ Chủ xem & sửa)
CREATE TABLE IF NOT EXISTS public.shop_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name text NOT NULL DEFAULT 'Shop Vòng Tay Handmade',
  default_wastage_rate numeric(8,6) NOT NULL DEFAULT 0.03 CHECK (default_wastage_rate >= 0 AND default_wastage_rate < 1),
  hourly_labor_rate numeric(18,4) NOT NULL DEFAULT 30000 CHECK (hourly_labor_rate >= 0),
  min_margin_alert numeric(8,6) NOT NULL DEFAULT 0.30 CHECK (min_margin_alert >= 0 AND min_margin_alert < 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.shop_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_shop_settings_updated_at ON public.shop_settings;
CREATE TRIGGER trg_shop_settings_updated_at
  BEFORE UPDATE ON public.shop_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Bảng nhà cung cấp (chỉ Chủ xem & sửa)
CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE,
  name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_suppliers_updated_at ON public.suppliers;
CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Bảng vật liệu (KHÔNG chứa giá nhập/giá vốn để đảm bảo nhân viên không truy cập được)
CREATE TABLE IF NOT EXISTS public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  category public.material_category NOT NULL DEFAULT 'khac',
  size_spec text,
  color text,
  stock_unit text NOT NULL,
  image_url text,
  min_stock_alert numeric(18,4) NOT NULL DEFAULT 0 CHECK (min_stock_alert >= 0),
  current_stock numeric(18,4) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_materials_category ON public.materials(category);
CREATE INDEX IF NOT EXISTS idx_materials_code ON public.materials(code);

DROP TRIGGER IF EXISTS trg_materials_updated_at ON public.materials;
CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Bảng giá vốn bình quân vật liệu (TÁCH RIÊNG - CHỈ CHỦ TRUY CẬP)
CREATE TABLE IF NOT EXISTS public.material_costs (
  material_id uuid PRIMARY KEY REFERENCES public.materials(id) ON DELETE CASCADE,
  avg_cost numeric(18,4) NOT NULL DEFAULT 0 CHECK (avg_cost >= 0),
  last_import_price numeric(18,4) NOT NULL DEFAULT 0 CHECK (last_import_price >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_material_costs_updated_at ON public.material_costs;
CREATE TRIGGER trg_material_costs_updated_at
  BEFORE UPDATE ON public.material_costs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Lịch sử giá nhập theo nhà cung cấp (CHỈ CHỦ TRUY CẬP)
CREATE TABLE IF NOT EXISTS public.supplier_price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  unit_price numeric(18,4) NOT NULL CHECK (unit_price >= 0),
  effective_unit_price numeric(18,4) NOT NULL CHECK (effective_unit_price >= 0),
  purchase_unit text NOT NULL,
  conversion_factor numeric(18,4) NOT NULL DEFAULT 1 CHECK (conversion_factor > 0),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  notes text
);

CREATE INDEX IF NOT EXISTS idx_supplier_price_history_supplier ON public.supplier_price_history(supplier_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_supplier_price_history_material ON public.supplier_price_history(material_id, recorded_at DESC);

-- 9. Nhật ký thao tác (Audit logs)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  table_name text NOT NULL,
  record_id text,
  summary text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- 10. Bật Row Level Security (RLS) cho tất cả bảng
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (
    id = auth.uid() OR public.is_owner()
  );

DROP POLICY IF EXISTS "profiles_owner_manage" ON public.profiles;
CREATE POLICY "profiles_owner_manage" ON public.profiles
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Policies: shop_settings (owner only)
DROP POLICY IF EXISTS "shop_settings_owner_only" ON public.shop_settings;
CREATE POLICY "shop_settings_owner_only" ON public.shop_settings
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Policies: suppliers (owner only)
DROP POLICY IF EXISTS "suppliers_owner_only" ON public.suppliers;
CREATE POLICY "suppliers_owner_only" ON public.suppliers
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Policies: materials (active members read/create/update; owner delete)
DROP POLICY IF EXISTS "materials_member_select" ON public.materials;
CREATE POLICY "materials_member_select" ON public.materials
  FOR SELECT USING (public.is_active_member());

DROP POLICY IF EXISTS "materials_member_insert" ON public.materials;
CREATE POLICY "materials_member_insert" ON public.materials
  FOR INSERT WITH CHECK (public.is_active_member());

DROP POLICY IF EXISTS "materials_member_update" ON public.materials;
CREATE POLICY "materials_member_update" ON public.materials
  FOR UPDATE USING (public.is_active_member()) WITH CHECK (public.is_active_member());

DROP POLICY IF EXISTS "materials_owner_delete" ON public.materials;
CREATE POLICY "materials_owner_delete" ON public.materials
  FOR DELETE USING (public.is_owner());

-- Policies: material_costs (OWNER ONLY - staff bị chặn hoàn toàn ở DB)
DROP POLICY IF EXISTS "material_costs_owner_only" ON public.material_costs;
CREATE POLICY "material_costs_owner_only" ON public.material_costs
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Policies: supplier_price_history (OWNER ONLY)
DROP POLICY IF EXISTS "supplier_price_history_owner_only" ON public.supplier_price_history;
CREATE POLICY "supplier_price_history_owner_only" ON public.supplier_price_history
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Policies: audit_logs
DROP POLICY IF EXISTS "audit_logs_owner_select" ON public.audit_logs;
CREATE POLICY "audit_logs_owner_select" ON public.audit_logs
  FOR SELECT USING (public.is_owner());

DROP POLICY IF EXISTS "audit_logs_member_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_member_insert" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_active_member() AND actor_id = auth.uid());

-- 11. Storage bucket cho ảnh vật liệu
INSERT INTO storage.buckets (id, name, public)
VALUES ('material-images', 'material-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "material_images_public_read" ON storage.objects;
CREATE POLICY "material_images_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'material-images');

DROP POLICY IF EXISTS "material_images_member_upload" ON storage.objects;
CREATE POLICY "material_images_member_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'material-images' AND public.is_active_member());

DROP POLICY IF EXISTS "material_images_owner_delete" ON storage.objects;
CREATE POLICY "material_images_owner_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'material-images' AND public.is_owner());
