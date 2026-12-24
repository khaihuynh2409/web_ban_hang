import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { sanitizeForRole } from '@/lib/rbac';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const isOwner = auth.profile.role === 'owner';
  const selectQuery = isOwner
    ? '*, quote_items(*), quote_cost_snapshots(*)'
    : 'id, quote_code, title, customer_name, discount_percent, discount_fixed, gross_selling_total, net_selling_total, notes, converted_order_id, created_at, quote_items(*)';

  const { data, error } = await auth.supabase
    .from('quotes')
    .select(selectQuery)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ quotes: sanitizeForRole(data ?? [], auth.profile.role) });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile, user } = auth;
  const body = await req.json();
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Vui lòng chọn ít nhất 1 sản phẩm.' }, { status: 400 });
  }

  const quoteCode = `BG-${Date.now().toString().slice(-6)}`;
  const { data: quote, error } = await supabase
    .from('quotes')
    .insert({
      quote_code: quoteCode,
      title: String(body.title || `Báo giá ${quoteCode}`),
      customer_name: body.customer_name ? String(body.customer_name) : null,
      discount_percent: Number(body.discount_percent ?? 0),
      discount_fixed: Number(body.discount_fixed ?? 0),
      gross_selling_total: Number(body.gross_selling_total ?? 0),
      net_selling_total: Number(body.net_selling_total ?? 0),
      notes: body.notes ? String(body.notes) : null,
      created_by: user.id,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const itemRows = items.map((it: Record<string, unknown>) => ({
    quote_id: quote.id,
    variant_id: it.variant_id,
    product_name_snapshot: it.product_name_snapshot,
    size_label_snapshot: it.size_label_snapshot,
    quantity: Number(it.quantity),
    unit_selling_price: Number(it.unit_selling_price),
    line_total: Number(it.quantity) * Number(it.unit_selling_price),
  }));

  await supabase.from('quote_items').insert(itemRows);

  if (profile.role === 'owner' && body.total_cost !== undefined) {
    await supabase.from('quote_cost_snapshots').insert({
      quote_id: quote.id,
      total_cost: Number(body.total_cost),
      gross_profit: Number(body.gross_profit ?? 0),
      margin_ratio: body.margin_ratio ?? null,
    });
  }

  return NextResponse.json({ quote }, { status: 201 });
}
