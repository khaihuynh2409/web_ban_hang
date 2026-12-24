import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền sửa công thức.' }, { status: 403 });
  }

  const body = await req.json();
  const { supabase } = auth;

  const variantId = body.id as string | undefined;
  const sku = String(body.sku ?? '').trim().toUpperCase();
  const sizeLabel = String(body.size_label ?? '').trim();

  if (!body.product_id || !sku || !sizeLabel) {
    return NextResponse.json({ error: 'Thiếu thông tin SKU hoặc Size.' }, { status: 400 });
  }

  let savedVariantId = variantId;

  if (variantId) {
    const { error } = await supabase
      .from('product_variants')
      .update({
        sku,
        size_label: sizeLabel,
        wrist_size_cm: body.wrist_size_cm ? Number(body.wrist_size_cm) : null,
        selling_price: Number(body.selling_price ?? 0),
      })
      .eq('id', variantId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  } else {
    const { data, error } = await supabase
      .from('product_variants')
      .insert({
        product_id: body.product_id,
        sku,
        size_label: sizeLabel,
        wrist_size_cm: body.wrist_size_cm ? Number(body.wrist_size_cm) : null,
        selling_price: Number(body.selling_price ?? 0),
      })
      .select('id')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    savedVariantId = data.id;
  }

  await supabase.from('product_variant_costs').upsert({
    variant_id: savedVariantId,
    labor_minutes: Number(body.labor_minutes ?? 0),
    wastage_rate_override:
      body.wastage_rate_override !== '' && body.wastage_rate_override !== null && body.wastage_rate_override !== undefined
        ? Number(body.wastage_rate_override)
        : null,
    target_margin: Math.min(0.99, Math.max(0, Number(body.target_margin ?? 0.55))),
  });

  if (Array.isArray(body.recipe_items)) {
    await supabase.from('variant_recipe_items').delete().eq('variant_id', savedVariantId);
    if (body.recipe_items.length > 0) {
      const rows = body.recipe_items.map((r: Record<string, unknown>) => ({
        variant_id: savedVariantId,
        material_id: r.material_id,
        quantity: Number(r.quantity),
        item_role: r.item_role === 'packaging' ? 'packaging' : 'material',
      }));
      const { error: recErr } = await supabase.from('variant_recipe_items').insert(rows);
      if (recErr) return NextResponse.json({ error: recErr.message }, { status: 400 });
    }
  }

  return NextResponse.json({ variant_id: savedVariantId });
}
