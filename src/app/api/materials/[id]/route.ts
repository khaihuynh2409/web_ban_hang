import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { sanitizeForRole } from '@/lib/rbac';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { id } = await context.params;
  const { supabase, profile, user } = auth;
  const body = await req.json();

  const updates: Record<string, unknown> = {};
  if (body.code !== undefined) updates.code = String(body.code).trim().toUpperCase();
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.category !== undefined) updates.category = body.category;
  if (body.size_spec !== undefined) updates.size_spec = body.size_spec ? String(body.size_spec).trim() : null;
  if (body.color !== undefined) updates.color = body.color ? String(body.color).trim() : null;
  if (body.stock_unit !== undefined) updates.stock_unit = String(body.stock_unit).trim();
  if (body.image_url !== undefined) updates.image_url = body.image_url ? String(body.image_url).trim() : null;
  if (body.min_stock_alert !== undefined) {
    const val = Number(body.min_stock_alert);
    if (!Number.isFinite(val) || val < 0) {
      return NextResponse.json({ error: 'Mức tồn tối thiểu không hợp lệ.' }, { status: 400 });
    }
    updates.min_stock_alert = val;
  }
  if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);

  const { data: updated, error } = await supabase
    .from('materials')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (profile.role === 'owner' && body.avg_cost !== undefined && body.avg_cost !== '') {
    const avgCost = Number(body.avg_cost);
    if (Number.isFinite(avgCost) && avgCost >= 0) {
      await supabase.from('material_costs').upsert({
        material_id: id,
        avg_cost: avgCost,
      });
    }
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    action: 'update',
    table_name: 'materials',
    record_id: id,
    summary: `Cập nhật vật liệu ${updated.code}`,
    new_data: updates,
  });

  return NextResponse.json({ material: sanitizeForRole(updated, profile.role) });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền xóa vật liệu.' }, { status: 403 });
  }

  const { id } = await context.params;
  const { error } = await auth.supabase.from('materials').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
