-- Giai đoạn 2: Phiếu nhập hàng, phân bổ chi phí, quy đổi đơn vị, sổ kho & giá bình quân

DO $$ BEGIN
  CREATE TYPE public.stock_movement_type AS ENUM (
    'import',
    'order_deduct',
    'order_return',
    'wastage',
    'adjustment',
    'stocktake',
    'opening_stock'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Phiếu nhập kho (nhân viên được tạo & xem số lượng, KHÔNG chứa giá)
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_code text NOT NULL UNIQUE,
  import_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name_snapshot text,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id uuid NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  purchase_unit text NOT NULL,
  conversion_factor numeric(18,4) NOT NULL DEFAULT 1 CHECK (conversion_factor > 0),
  purchase_qty numeric(18,4) NOT NULL CHECK (purchase_qty > 0),
  stock_qty numeric(18,4) NOT NULL CHECK (stock_qty > 0)
);

-- 2. Chi phí & giá phiếu nhập (TÁCH RIÊNG - CHỈ CHỦ TRUY CẬP)
CREATE TABLE IF NOT EXISTS public.purchase_order_costs (
  purchase_order_id uuid PRIMARY KEY REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  subtotal_amount numeric(18,4) NOT NULL DEFAULT 0 CHECK (subtotal_amount >= 0),
  shipping_fee numeric(18,4) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  discount_amount numeric(18,4) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount numeric(18,4) NOT NULL DEFAULT 0 CHECK (total_amount >= 0)
);

CREATE TABLE IF NOT EXISTS public.purchase_order_item_costs (
  purchase_order_item_id uuid PRIMARY KEY REFERENCES public.purchase_order_items(id) ON DELETE CASCADE,
  unit_price_purchase numeric(18,4) NOT NULL DEFAULT 0 CHECK (unit_price_purchase >= 0),
  line_value numeric(18,4) NOT NULL DEFAULT 0 CHECK (line_value >= 0),
  allocated_shipping numeric(18,4) NOT NULL DEFAULT 0,
  allocated_discount numeric(18,4) NOT NULL DEFAULT 0,
  effective_total_cost numeric(18,4) NOT NULL DEFAULT 0 CHECK (effective_total_cost >= 0),
  effective_unit_cost_stock numeric(18,4) NOT NULL DEFAULT 0 CHECK (effective_unit_cost_stock >= 0)
);

-- 3. Sổ xuất nhập kho bất biến (stock_movements)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  movement_type public.stock_movement_type NOT NULL,
  quantity_delta numeric(18,4) NOT NULL CHECK (quantity_delta <> 0),
  balance_after numeric(18,4) NOT NULL CHECK (balance_after >= 0),
  reference_type text,
  reference_id text,
  reason text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_material ON public.stock_movements(material_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created_at ON public.stock_movements(created_at DESC);

-- Bật RLS
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_item_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "po_member_select" ON public.purchase_orders
  FOR SELECT USING (public.is_active_member());
CREATE POLICY "po_member_insert" ON public.purchase_orders
  FOR INSERT WITH CHECK (public.is_active_member());

CREATE POLICY "poi_member_select" ON public.purchase_order_items
  FOR SELECT USING (public.is_active_member());
CREATE POLICY "poi_member_insert" ON public.purchase_order_items
  FOR INSERT WITH CHECK (public.is_active_member());

CREATE POLICY "poc_owner_only" ON public.purchase_order_costs
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "poic_owner_only" ON public.purchase_order_item_costs
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "sm_member_select" ON public.stock_movements
  FOR SELECT USING (public.is_active_member());

-- Hàm lấy danh sách tên NCC an toàn cho nhân viên chọn khi tạo phiếu nhập (không lộ SĐT/ghi chú/giá)
CREATE OR REPLACE FUNCTION public.rpc_list_supplier_options()
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, name
  FROM public.suppliers
  WHERE is_active = true AND public.is_active_member()
  ORDER BY name ASC;
$$;

-- RPC tạo phiếu nhập kho nguyên tử (phân bổ ship & chiết khấu theo tỷ lệ giá trị, cập nhật bình quân gia quyền)
CREATE OR REPLACE FUNCTION public.rpc_create_purchase_order(
  p_import_date date,
  p_supplier_id uuid,
  p_notes text,
  p_shipping_fee numeric,
  p_discount_amount numeric,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
  v_actor uuid := auth.uid();
  v_po_id uuid;
  v_po_code text;
  v_supplier_name text;
  v_subtotal numeric(18,4) := 0;
  v_shipping numeric(18,4) := GREATEST(COALESCE(p_shipping_fee, 0), 0);
  v_discount numeric(18,4) := GREATEST(COALESCE(p_discount_amount, 0), 0);
  v_item jsonb;
  v_mat record;
  v_item_id uuid;
  v_purchase_qty numeric(18,4);
  v_conv numeric(18,4);
  v_stock_qty numeric(18,4);
  v_unit_price numeric(18,4);
  v_line_value numeric(18,4);
  v_ratio numeric(18,8);
  v_alloc_ship numeric(18,4);
  v_alloc_disc numeric(18,4);
  v_eff_total numeric(18,4);
  v_eff_unit numeric(18,4);
  v_old_avg numeric(18,4);
  v_new_avg numeric(18,4);
  v_new_stock numeric(18,4);
BEGIN
  v_role := public.current_user_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Không có quyền thực hiện.';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Phiếu nhập phải có ít nhất 1 dòng vật liệu.';
  END IF;

  IF p_supplier_id IS NOT NULL THEN
    SELECT name INTO v_supplier_name FROM public.suppliers WHERE id = p_supplier_id;
  END IF;

  v_po_code := 'PN-' || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD-HH24MISS');

  INSERT INTO public.purchase_orders (po_code, import_date, supplier_id, supplier_name_snapshot, notes, created_by)
  VALUES (v_po_code, COALESCE(p_import_date, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date), p_supplier_id, v_supplier_name, p_notes, v_actor)
  RETURNING id INTO v_po_id;

  -- Tính tổng tiền hàng nếu là Chủ shop
  IF v_role = 'owner' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
      v_purchase_qty := (v_item->>'purchase_qty')::numeric;
      v_unit_price := COALESCE((v_item->>'unit_price_purchase')::numeric, 0);
      v_subtotal := v_subtotal + (v_purchase_qty * v_unit_price);
    END LOOP;

    INSERT INTO public.purchase_order_costs (purchase_order_id, subtotal_amount, shipping_fee, discount_amount, total_amount)
    VALUES (v_po_id, v_subtotal, v_shipping, v_discount, GREATEST(v_subtotal + v_shipping - v_discount, 0));
  END IF;

  -- Xử lý từng dòng theo thứ tự khóa vật liệu
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_mat
    FROM public.materials
    WHERE id = (v_item->>'material_id')::uuid
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Vật liệu không tồn tại.';
    END IF;

    v_purchase_qty := (v_item->>'purchase_qty')::numeric;
    v_conv := COALESCE((v_item->>'conversion_factor')::numeric, 1);
    IF v_purchase_qty <= 0 OR v_conv <= 0 THEN
      RAISE EXCEPTION 'Số lượng nhập và hệ số quy đổi phải lớn hơn 0.';
    END IF;

    v_stock_qty := v_purchase_qty * v_conv;
    v_new_stock := v_mat.current_stock + v_stock_qty;

    INSERT INTO public.purchase_order_items (
      purchase_order_id, material_id, purchase_unit, conversion_factor, purchase_qty, stock_qty
    ) VALUES (
      v_po_id, v_mat.id, COALESCE(NULLIF(v_item->>'purchase_unit', ''), v_mat.stock_unit), v_conv, v_purchase_qty, v_stock_qty
    ) RETURNING id INTO v_item_id;

    UPDATE public.materials SET current_stock = v_new_stock WHERE id = v_mat.id;

    INSERT INTO public.stock_movements (
      material_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, reason, created_by
    ) VALUES (
      v_mat.id, 'import', v_stock_qty, v_new_stock, 'purchase_order', v_po_id::text, 'Nhập hàng ' || v_po_code, v_actor
    );

    IF v_role = 'owner' THEN
      v_unit_price := COALESCE((v_item->>'unit_price_purchase')::numeric, 0);
      v_line_value := v_purchase_qty * v_unit_price;

      IF v_subtotal > 0 THEN
        v_ratio := v_line_value / v_subtotal;
      ELSE
        v_ratio := 1.0 / jsonb_array_length(p_items);
      END IF;

      v_alloc_ship := v_shipping * v_ratio;
      v_alloc_disc := v_discount * v_ratio;
      v_eff_total := GREATEST(v_line_value + v_alloc_ship - v_alloc_disc, 0);
      v_eff_unit := ROUND(v_eff_total / v_stock_qty, 4);

      INSERT INTO public.purchase_order_item_costs (
        purchase_order_item_id, unit_price_purchase, line_value, allocated_shipping, allocated_discount, effective_total_cost, effective_unit_cost_stock
      ) VALUES (
        v_item_id, v_unit_price, v_line_value, v_alloc_ship, v_alloc_disc, v_eff_total, v_eff_unit
      );

      SELECT COALESCE(avg_cost, 0) INTO v_old_avg
      FROM public.material_costs WHERE material_id = v_mat.id;
      v_old_avg := COALESCE(v_old_avg, 0);

      v_new_avg := ROUND(((v_mat.current_stock * v_old_avg) + (v_stock_qty * v_eff_unit)) / v_new_stock, 4);

      INSERT INTO public.material_costs (material_id, avg_cost, last_import_price)
      VALUES (v_mat.id, v_new_avg, v_eff_unit)
      ON CONFLICT (material_id) DO UPDATE SET
        avg_cost = EXCLUDED.avg_cost,
        last_import_price = EXCLUDED.last_import_price;

      IF p_supplier_id IS NOT NULL THEN
        INSERT INTO public.supplier_price_history (
          supplier_id, material_id, unit_price, effective_unit_price, purchase_unit, conversion_factor, notes
        ) VALUES (
          p_supplier_id, v_mat.id, v_unit_price, v_eff_unit,
          COALESCE(NULLIF(v_item->>'purchase_unit', ''), v_mat.stock_unit), v_conv, v_po_code
        );
      END IF;
    END IF;
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action, table_name, record_id, summary)
  VALUES (v_actor, 'create', 'purchase_orders', v_po_id::text, 'Tạo phiếu nhập ' || v_po_code);

  RETURN jsonb_build_object('id', v_po_id, 'po_code', v_po_code);
END;
$$;

-- RPC điều chỉnh kho / hao hụt / kiểm kê / tồn đầu kỳ (chống tồn âm, khóa FOR UPDATE)
CREATE OR REPLACE FUNCTION public.rpc_adjust_stock(
  p_material_id uuid,
  p_movement_type public.stock_movement_type,
  p_quantity_delta numeric,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
  v_actor uuid := auth.uid();
  v_mat record;
  v_new_stock numeric(18,4);
BEGIN
  v_role := public.current_user_role();
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Không có quyền thực hiện.';
  END IF;

  IF p_quantity_delta IS NULL OR p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'Số lượng điều chỉnh phải khác 0.';
  END IF;

  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'Vui lòng nhập lý do điều chỉnh / kiểm kê.';
  END IF;

  SELECT * INTO v_mat FROM public.materials WHERE id = p_material_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vật liệu không tồn tại.';
  END IF;

  v_new_stock := v_mat.current_stock + p_quantity_delta;
  IF v_new_stock < 0 THEN
    RAISE EXCEPTION 'Không đủ tồn kho (% chỉ còn %).', v_mat.code, v_mat.current_stock;
  END IF;

  UPDATE public.materials SET current_stock = v_new_stock WHERE id = v_mat.id;

  INSERT INTO public.stock_movements (
    material_id, movement_type, quantity_delta, balance_after, reference_type, reason, created_by
  ) VALUES (
    v_mat.id, p_movement_type, p_quantity_delta, v_new_stock, 'manual_adjustment', btrim(p_reason), v_actor
  );

  INSERT INTO public.audit_logs (actor_id, action, table_name, record_id, summary)
  VALUES (v_actor, 'adjust', 'materials', v_mat.id::text, 'Điều chỉnh kho ' || v_mat.code || ': ' || p_quantity_delta || ' (' || btrim(p_reason) || ')');

  RETURN jsonb_build_object('material_id', v_mat.id, 'balance_after', v_new_stock);
END;
$$;
