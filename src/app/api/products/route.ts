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

  const initialVariant = body.initial_variant as Record<string, unknown> | undefined;
  const variantSku = initialVariant ? String(initialVariant.sku ?? '').trim().toUpperCase() : '';
  const variantSizeLabel = initialVariant ? String(initialVariant.size_label ?? '').trim() : '';

  if (initialVariant && (!variantSku || !variantSizeLabel)) {
    return NextResponse.json({ error: 'Vui lòng nhập đầy đủ SKU và Tên Size.' }, { status: 400 });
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
    if (error.code === '23505') {
      return NextResponse.json({ error: `Mã sản phẩm "${code}" đã tồn tại.` }, { status: 400 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (initialVariant) {
    const { data: variant, error: varErr } = await auth.supabase
      .from('product_variants')
      .insert({
        product_id: product.id,
        sku: variantSku,
        size_label: variantSizeLabel,
        wrist_size_cm: initialVariant.wrist_size_cm ? Number(initialVariant.wrist_size_cm) : null,
        selling_price: Number(initialVariant.selling_price ?? 0),
      })
      .select('id')
      .single();

    if (varErr) {
      await auth.supabase.from('products').delete().eq('id', product.id);
      if (varErr.code === '23505' || varErr.message.includes('product_variants_sku_key')) {
        return NextResponse.json(
          { error: `Mã SKU "${variantSku}" đã tồn tại. Vui lòng nhập mã SKU khác.` },
          { status: 400 }
        );
      }
      return NextResponse.json({ error: varErr.message }, { status: 400 });
    }

    await auth.supabase.from('product_variant_costs').upsert({
      variant_id: variant.id,
      labor_minutes: Number(initialVariant.labor_minutes ?? 0),
      wastage_rate_override:
        initialVariant.wastage_rate_override !== '' &&
        initialVariant.wastage_rate_override !== null &&
        initialVariant.wastage_rate_override !== undefined
          ? Number(initialVariant.wastage_rate_override)
          : null,
      target_margin: Math.min(0.99, Math.max(0, Number(initialVariant.target_margin ?? 0.55))),
    });

    if (Array.isArray(initialVariant.recipe_items) && initialVariant.recipe_items.length > 0) {
      const rows = initialVariant.recipe_items.map((r: Record<string, unknown>) => ({
        variant_id: variant.id,
        material_id: r.material_id,
        quantity: Number(r.quantity),
        item_role: r.item_role === 'packaging' ? 'packaging' : 'material',
      }));
      const { error: recErr } = await auth.supabase.from('variant_recipe_items').insert(rows);
      if (recErr) {
        await auth.supabase.from('products').delete().eq('id', product.id);
        return NextResponse.json({ error: recErr.message }, { status: 400 });
      }
    }
  }

  return NextResponse.json({ product }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền xóa sản phẩm.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Thiếu ID sản phẩm.' }, { status: 400 });
  }

  const { error } = await auth.supabase.from('products').delete().eq('id', id);
  if (error) {
    if (error.code === '23503') {
      return NextResponse.json(
        { error: 'Không thể xóa mẫu vòng này vì đã có trong đơn hàng hoặc báo giá.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
