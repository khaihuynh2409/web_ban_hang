-- Giai đoạn 5: Chi phí vận hành (chỉ Chủ xem & sửa)

DO $$ BEGIN
  CREATE TYPE public.expense_category AS ENUM (
    'ads',
    'platform_fee',
    'shop_shipping',
    'rent',
    'tools',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
  category public.expense_category NOT NULL DEFAULT 'other',
  amount numeric(18,4) NOT NULL CHECK (amount >= 0),
  description text NOT NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date DESC);

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expenses_owner_only" ON public.expenses
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Cấp quyền thực thi cho vai trò authenticated (RLS vẫn kiểm soát quyền theo từng bảng/dòng)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
