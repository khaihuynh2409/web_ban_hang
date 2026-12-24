import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { sanitizeForRole } from '@/lib/rbac';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;
  const isOwner = profile.role === 'owner';

  const variantSelect = isOwner
    ? '*, product_variant_costs(*), variant_recipe_items(*, materials(id, code, name, stock_unit, current_stock, material_costs(avg_cost)))'
    : 'id, product_id, sku, size_label, wrist_size_cm, selling_price, is_active, variant_recipe_items(id, material_id, quantity, item_role, materials(id, code, name, stock_unit, current_stock))';

  const { data, error } = await supabase
    .from('products')
    .select(`*, product_variants(${variantSelect})`)
    .order('code', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    products: sanitizeForRole(data ?? [], profile.role),
  });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền tạo sản phẩm.' }, { status: 403 });
  }

  const body = await req.json();
  const code = String(body.code ?? '').trim().toUpperCase();
  const name = String(body.name ?? '').trim();

  if (!code || !name) {
    return NextResponse.json({ error: 'Vui lòng nhập Mã SP và Tên sản phẩm.' }, { status: 400 });
  }

  const { data: product, error } = await auth.supabase
    .from('products')
    .insert({
      code,
      name,
      description: body.description ? String(body.description).trim() : null,
      slug: code.toLowerCase(),
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ product }, { status: 201 });
}
