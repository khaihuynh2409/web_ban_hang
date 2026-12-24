import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { sanitizeForRole } from '@/lib/rbac';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const isOwner = auth.profile.role === 'owner';
  const itemSelect = isOwner
    ? '*, order_item_costs(*), product_variants(sku, variant_recipe_items(quantity, item_role, materials(code, name, stock_unit)))'
    : 'id, order_id, variant_id, product_name_snapshot, size_label_snapshot, quantity, unit_selling_price, line_total, product_variants(sku, variant_recipe_items(quantity, item_role, materials(code, name, stock_unit)))';

  const { data, error } = await auth.supabase
    .from('orders')
    .select(`*, order_items(${itemSelect})`)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ orders: sanitizeForRole(data ?? [], auth.profile.role) });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, user } = auth;
  const body = await req.json();
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Đơn hàng phải có ít nhất 1 sản phẩm.' }, { status: 400 });
  }

  const grossAmount = items.reduce(
    (s: number, it: Record<string, unknown>) =>
      s + Number(it.quantity) * Number(it.unit_selling_price),
    0
  );
  const discountAmount = Math.max(0, Number(body.discount_amount ?? 0));
  const shippingFeeCustomer = Math.max(0, Number(body.shipping_fee_customer ?? 0));
  const finalAmount = Math.max(0, grossAmount - discountAmount);

  const orderCode = `DH-${Date.now().toString().slice(-6)}`;

  const { data: order, error } = await supabase
    .from('orders')
    .insert({
      order_code: orderCode,
      customer_id: body.customer_id || null,
      customer_name_snapshot: String(body.customer_name_snapshot || 'Khách lẻ').trim(),
      customer_phone_snapshot: body.customer_phone_snapshot
        ? String(body.customer_phone_snapshot).trim()
        : null,
      shipping_address: body.shipping_address ? String(body.shipping_address).trim() : null,
      channel: body.channel || 'zalo',
      external_order_id: body.external_order_id ? String(body.external_order_id).trim() : null,
      status: 'new',
      gross_amount: grossAmount,
      discount_amount: discountAmount,
      shipping_fee_customer: shippingFeeCustomer,
      final_amount: finalAmount,
      notes: body.notes ? String(body.notes).trim() : null,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const orderItems = items.map((it: Record<string, unknown>) => ({
    order_id: order.id,
    variant_id: it.variant_id,
    product_name_snapshot: it.product_name_snapshot,
    size_label_snapshot: it.size_label_snapshot,
    quantity: Number(it.quantity),
    unit_selling_price: Number(it.unit_selling_price),
    line_total: Number(it.quantity) * Number(it.unit_selling_price),
  }));

  const { error: oiErr } = await supabase.from('order_items').insert(orderItems);
  if (oiErr) return NextResponse.json({ error: oiErr.message }, { status: 400 });

  return NextResponse.json({ order }, { status: 201 });
}
