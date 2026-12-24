import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { sanitizeForRole } from '@/lib/rbac';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;
  const isOwner = profile.role === 'owner';

  const selectQuery = isOwner
    ? '*, purchase_order_costs(*), purchase_order_items(*, materials(code, name, stock_unit), purchase_order_item_costs(*))'
    : 'id, po_code, import_date, supplier_name_snapshot, notes, created_at, purchase_order_items(id, material_id, purchase_unit, conversion_factor, purchase_qty, stock_qty, materials(code, name, stock_unit))';

  const { data, error } = await supabase
    .from('purchase_orders')
    .select(selectQuery)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    purchaseOrders: sanitizeForRole(data ?? [], profile.role),
  });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;
  const body = await req.json();

  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json(
      { error: 'Phiếu nhập phải có ít nhất 1 dòng vật liệu.' },
      { status: 400 }
    );
  }

  // Nếu là nhân viên, loại bỏ mọi trường giá trước khi gọi RPC
  const safeItems = items.map((it: Record<string, unknown>) => ({
    material_id: it.material_id,
    purchase_unit: it.purchase_unit,
    conversion_factor: Number(it.conversion_factor ?? 1),
    purchase_qty: Number(it.purchase_qty),
    unit_price_purchase: profile.role === 'owner' ? Number(it.unit_price_purchase ?? 0) : 0,
  }));

  const { data, error } = await supabase.rpc('rpc_create_purchase_order', {
    p_import_date: body.import_date || null,
    p_supplier_id: body.supplier_id || null,
    p_notes: body.notes || null,
    p_shipping_fee: profile.role === 'owner' ? Number(body.shipping_fee ?? 0) : 0,
    p_discount_amount: profile.role === 'owner' ? Number(body.discount_amount ?? 0) : 0,
    p_items: safeItems,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ result: data }, { status: 201 });
}
