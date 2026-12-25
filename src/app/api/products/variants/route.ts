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

  const formatVariantError = (err: { code?: string; message: string }) => {
    if (err.code === '23505' || err.message.includes('product_variants_sku_key')) {
      return `Mã SKU "${sku}" đã tồn tại. Vui lòng nhập mã SKU khác.`;
    }
    return err.message;
  };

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
    if (error) return NextResponse.json({ error: formatVariantError(error) }, { status: 400 });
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
    if (error) return NextResponse.json({ error: formatVariantError(error) }, { status: 400 });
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

export async function PATCH(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền thêm vật liệu.' }, { status: 403 });
  }

  const body = await req.json();
  const variantId = body.variant_id as string | undefined;
  const items = Array.isArray(body.items) ? body.items : [];

  if (!variantId || items.length === 0) {
    return NextResponse.json({ error: 'Thiếu thông tin size hoặc vật liệu.' }, { status: 400 });
  }

  const { supabase } = auth;
  const { data: existing, error: fetchErr } = await supabase
    .from('variant_recipe_items')
    .select('id, material_id, quantity, item_role')
    .eq('variant_id', variantId);

  if (fetchErr) {
    return NextResponse.json({ error: fetchErr.message }, { status: 400 });
  }

  const existingMap = new Map<string, { id: string; quantity: number }>();
  for (const row of existing ?? []) {
    existingMap.set(`${row.material_id}::${row.item_role}`, {
      id: row.id,
      quantity: Number(row.quantity),
    });
  }

  const toInsert: {
    variant_id: string;
    material_id: string;
    quantity: number;
    item_role: 'material' | 'packaging';
  }[] = [];

  for (const raw of items as Record<string, unknown>[]) {
    const materialId = String(raw.material_id ?? '');
    const qty = Number(raw.quantity ?? 0);
    const role: 'material' | 'packaging' = raw.item_role === 'packaging' ? 'packaging' : 'material';
    if (!materialId || qty <= 0) continue;

    const key = `${materialId}::${role}`;
    const found = existingMap.get(key);
    if (found) {
      const nextQty = found.quantity + qty;
      const { error: updErr } = await supabase
        .from('variant_recipe_items')
        .update({ quantity: nextQty })
        .eq('id', found.id);
      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });
      found.quantity = nextQty;
    } else {
      const pending = toInsert.find((x) => x.material_id === materialId && x.item_role === role);
      if (pending) {
        pending.quantity += qty;
      } else {
        toInsert.push({ variant_id: variantId, material_id: materialId, quantity: qty, item_role: role });
      }
    }
  }

  if (toInsert.length > 0) {
    const { error: insErr } = await supabase.from('variant_recipe_items').insert(toInsert);
    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền xóa size.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Thiếu ID size sản phẩm.' }, { status: 400 });
  }

  const { error } = await auth.supabase.from('product_variants').delete().eq('id', id);
  if (error) {
    if (error.code === '23503') {
      return NextResponse.json(
        { error: 'Không thể xóa size này vì đã được sử dụng trong đơn hàng hoặc báo giá.' },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
