-- Giai đoạn 4: Khách hàng, Đơn hàng, trừ kho đồng thời & hoàn/hủy đơn

DO $$ BEGIN
  CREATE TYPE public.order_channel AS ENUM (
    'zalo',
    'facebook',
    'shopee',
    'tiktok',
    'direct',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM (
    'new',
    'confirmed',
    'in_progress',
    'shipping',
    'completed',
    'cancelled',
    'returned'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  zalo_or_fb text,
  wrist_size_cm numeric(6,2),
  address text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text NOT NULL UNIQUE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name_snapshot text NOT NULL,
  customer_phone_snapshot text,
  shipping_address text,
  channel public.order_channel NOT NULL DEFAULT 'zalo',
  external_order_id text,
  status public.order_status NOT NULL DEFAULT 'new',
  gross_amount numeric(18,4) NOT NULL DEFAULT 0 CHECK (gross_amount >= 0),
  discount_amount numeric(18,4) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  shipping_fee_customer numeric(18,4) NOT NULL DEFAULT 0 CHECK (shipping_fee_customer >= 0),
  final_amount numeric(18,4) NOT NULL DEFAULT 0 CHECK (final_amount >= 0),
  stock_deducted_at timestamptz,
  stock_returned_at timestamptz,
  return_resolution text, -- 'restock' | 'wastage'
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  product_name_snapshot text NOT NULL,
  size_label_snapshot text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_selling_price numeric(18,4) NOT NULL CHECK (unit_selling_price >= 0),
  line_total numeric(18,4) NOT NULL CHECK (line_total >= 0)
);

-- Giá vốn & lãi gộp chốt cố định tại thời điểm trừ kho (CHỈ CHỦ TRUY CẬP)
CREATE TABLE IF NOT EXISTS public.order_item_costs (
  order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id) ON DELETE CASCADE,
  materials_cost numeric(18,4) NOT NULL DEFAULT 0,
  wastage_cost numeric(18,4) NOT NULL DEFAULT 0,
  packaging_cost numeric(18,4) NOT NULL DEFAULT 0,
  labor_cost numeric(18,4) NOT NULL DEFAULT 0,
  unit_cost_snapshot numeric(18,4) NOT NULL DEFAULT 0,
  total_cost_snapshot numeric(18,4) NOT NULL DEFAULT 0,
  net_revenue_snapshot numeric(18,4) NOT NULL DEFAULT 0,
  gross_profit_snapshot numeric(18,4) NOT NULL DEFAULT 0,
  locked_at timestamptz NOT NULL DEFAULT now()
);

-- Bật RLS
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_costs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customers_member_all" ON public.customers
  FOR ALL USING (public.is_active_member()) WITH CHECK (public.is_active_member());

CREATE POLICY "orders_member_select" ON public.orders
  FOR SELECT USING (public.is_active_member());
CREATE POLICY "orders_member_insert" ON public.orders
  FOR INSERT WITH CHECK (public.is_active_member());
CREATE POLICY "orders_member_update" ON public.orders
  FOR UPDATE USING (public.is_active_member()) WITH CHECK (public.is_active_member());

CREATE POLICY "oi_member_select" ON public.order_items
  FOR SELECT USING (public.is_active_member());
CREATE POLICY "oi_member_insert" ON public.order_items
  FOR INSERT WITH CHECK (public.is_active_member());

CREATE POLICY "oic_owner_only" ON public.order_item_costs
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- RPC chuyển trạng thái đơn hàng nguyên tử:
-- 1) Sang 'in_progress' (chưa trừ kho): khóa FOR UPDATE từng vật liệu theo thứ tự id, kiểm tra đủ tồn (chống tồn âm & race condition), trừ kho & chốt cứng giá vốn.
-- 2) Sang 'cancelled' hoặc 'returned' sau khi đã trừ kho (và chưa hoàn kho): hỏi 'restock' (có tùy chọn restock_packaging) hoặc 'wastage', đảm bảo không cộng kho 2 lần.
CREATE OR REPLACE FUNCTION public.rpc_transition_order_status(
  p_order_id uuid,
  p_new_status public.order_status,
  p_return_mode text DEFAULT NULL,
  p_restock_packaging boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
  v_actor uuid := auth.uid();
  v_order record;
  v_settings record;
  v_req record;
  v_mat record;
  v_new_stock numeric(18,4);
  v_item record;
  v_mat_cost numeric(18,4);
  v_pkg_cost numeric(18,4);
  v_wastage_rate numeric(8,6);
  v_wastage_cost numeric(18,4);
  v_labor_mins numeric(10,2);
  v_labor_cost numeric(18,4);
  v_unit_cost numeric(18,4);
  v_total_cost numeric(18,4);
  v_order_discount_ratio numeric(18,8);
  v_net_rev numeric(18,4);
BEGIN
  v_role := public.current_user_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Không có quyền thực hiện.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy đơn hàng.';
  END IF;

  SELECT * INTO v_settings FROM public.shop_settings WHERE id = 1;

  -- Trường hợp 1: Chuyển sang "Đang làm" -> Trừ kho & chốt giá vốn (chỉ làm 1 lần khi stock_deducted_at IS NULL)
  IF p_new_status = 'in_progress' AND v_order.stock_deducted_at IS NULL THEN
    -- Tổng hợp lượng vật liệu cần dùng cho toàn bộ đơn, khóa theo thứ tự material_id để chống deadlock
    FOR v_req IN
      SELECT vri.material_id, SUM(vri.quantity * oi.quantity) AS total_needed
      FROM public.order_items oi
      JOIN public.variant_recipe_items vri ON vri.variant_id = oi.variant_id
      WHERE oi.order_id = p_order_id
      GROUP BY vri.material_id
      ORDER BY vri.material_id ASC
    LOOP
      SELECT * INTO v_mat FROM public.materials WHERE id = v_req.material_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Thiếu thông tin vật liệu trong công thức.';
      END IF;

      IF v_mat.current_stock < v_req.total_needed THEN
        RAISE EXCEPTION 'Không đủ tồn kho vật liệu % (%): cần %, còn %.',
          v_mat.code, v_mat.name, v_req.total_needed, v_mat.current_stock;
      END IF;

      v_new_stock := v_mat.current_stock - v_req.total_needed;
      UPDATE public.materials SET current_stock = v_new_stock WHERE id = v_mat.id;

      INSERT INTO public.stock_movements (
        material_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, reason, created_by
      ) VALUES (
        v_mat.id, 'order_deduct', -v_req.total_needed, v_new_stock, 'order', p_order_id::text,
        'Trừ kho làm đơn ' || v_order.order_code, v_actor
      );
    END LOOP;

    -- Chốt cứng giá vốn & lãi gộp cho từng dòng đơn hàng tại thời điểm trừ kho
    v_order_discount_ratio := CASE
      WHEN v_order.gross_amount > 0 THEN GREATEST(0, 1 - (v_order.discount_amount / v_order.gross_amount))
      ELSE 1
    END;

    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
      SELECT COALESCE(SUM(vri.quantity * COALESCE(mc.avg_cost, 0)), 0) INTO v_mat_cost
      FROM public.variant_recipe_items vri
      LEFT JOIN public.material_costs mc ON mc.material_id = vri.material_id
      WHERE vri.variant_id = v_item.variant_id AND vri.item_role = 'material';

      SELECT COALESCE(SUM(vri.quantity * COALESCE(mc.avg_cost, 0)), 0) INTO v_pkg_cost
      FROM public.variant_recipe_items vri
      LEFT JOIN public.material_costs mc ON mc.material_id = vri.material_id
      WHERE vri.variant_id = v_item.variant_id AND vri.item_role = 'packaging';

      SELECT COALESCE(pvc.wastage_rate_override, v_settings.default_wastage_rate),
             COALESCE(pvc.labor_minutes, 0)
      INTO v_wastage_rate, v_labor_mins
      FROM public.product_variants pv
      LEFT JOIN public.product_variant_costs pvc ON pvc.variant_id = pv.id
      WHERE pv.id = v_item.variant_id;

      v_wastage_cost := v_mat_cost * COALESCE(v_wastage_rate, 0.03);
      v_labor_cost := (COALESCE(v_labor_mins, 0) / 60.0) * COALESCE(v_settings.hourly_labor_rate, 30000);
      v_unit_cost := v_mat_cost + v_wastage_cost + v_pkg_cost + v_labor_cost;
      v_total_cost := v_unit_cost * v_item.quantity;
      v_net_rev := v_item.line_total * v_order_discount_ratio;

      INSERT INTO public.order_item_costs (
        order_item_id, materials_cost, wastage_cost, packaging_cost, labor_cost,
        unit_cost_snapshot, total_cost_snapshot, net_revenue_snapshot, gross_profit_snapshot
      ) VALUES (
        v_item.id, v_mat_cost, v_wastage_cost, v_pkg_cost, v_labor_cost,
        v_unit_cost, v_total_cost, v_net_rev, v_net_rev - v_total_cost
      )
      ON CONFLICT (order_item_id) DO NOTHING;
    END LOOP;

    UPDATE public.orders
    SET status = p_new_status, stock_deducted_at = now()
    WHERE id = p_order_id;

  -- Trường hợp 2: Hủy hoặc Hoàn hàng sau khi đã trừ kho (và chưa xử lý hoàn kho)
  ELSIF p_new_status IN ('cancelled', 'returned')
    AND v_order.stock_deducted_at IS NOT NULL
    AND v_order.stock_returned_at IS NULL THEN

    IF p_return_mode NOT IN ('restock', 'wastage') THEN
      RAISE EXCEPTION 'Đơn đã trừ kho: vui lòng chọn "restock" (nhập lại kho) hoặc "wastage" (ghi hao hụt).';
    END IF;

    IF p_return_mode = 'restock' THEN
      FOR v_req IN
        SELECT vri.material_id, SUM(vri.quantity * oi.quantity) AS total_return
        FROM public.order_items oi
        JOIN public.variant_recipe_items vri ON vri.variant_id = oi.variant_id
        WHERE oi.order_id = p_order_id
          AND (vri.item_role = 'material' OR p_restock_packaging = true)
        GROUP BY vri.material_id
        ORDER BY vri.material_id ASC
      LOOP
        SELECT * INTO v_mat FROM public.materials WHERE id = v_req.material_id FOR UPDATE;
        v_new_stock := v_mat.current_stock + v_req.total_return;
        UPDATE public.materials SET current_stock = v_new_stock WHERE id = v_mat.id;

        INSERT INTO public.stock_movements (
          material_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, reason, created_by
        ) VALUES (
          v_mat.id, 'order_return', v_req.total_return, v_new_stock, 'order', p_order_id::text,
          'Nhập lại kho do ' || p_new_status::text || ' đơn ' || v_order.order_code, v_actor
        );
      END LOOP;
    END IF;

    UPDATE public.orders
    SET status = p_new_status,
        stock_returned_at = now(),
        return_resolution = p_return_mode
    WHERE id = p_order_id;

  ELSE
    UPDATE public.orders SET status = p_new_status WHERE id = p_order_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, table_name, record_id, summary)
  VALUES (v_actor, 'status_change', 'orders', p_order_id::text, 'Đơn ' || v_order.order_code || ' -> ' || p_new_status::text);

  RETURN jsonb_build_object('order_id', p_order_id, 'status', p_new_status);
END;
$$;
