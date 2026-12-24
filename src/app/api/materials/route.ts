import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { sanitizeForRole } from '@/lib/rbac';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;
  const isOwner = profile.role === 'owner';

  const selectQuery = isOwner
    ? '*, material_costs(avg_cost, last_import_price, updated_at)'
    : 'id, code, name, category, size_spec, color, stock_unit, image_url, min_stock_alert, current_stock, is_active, created_at, updated_at';

  const { data, error } = await supabase
    .from('materials')
    .select(selectQuery)
    .order('code', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    materials: sanitizeForRole(data ?? [], profile.role),
  });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile, user } = auth;
  const body = await req.json();

  const code = String(body.code ?? '').trim().toUpperCase();
  const name = String(body.name ?? '').trim();
  const stockUnit = String(body.stock_unit ?? '').trim();

  if (!code || !name || !stockUnit) {
    return NextResponse.json(
      { error: 'Vui lòng nhập đầy đủ Mã vật liệu, Tên vật liệu và Đơn vị tính.' },
      { status: 400 }
    );
  }

  const minStockAlert = Number(body.min_stock_alert ?? 0);
  if (!Number.isFinite(minStockAlert) || minStockAlert < 0) {
    return NextResponse.json({ error: 'Mức tồn tối thiểu không hợp lệ.' }, { status: 400 });
  }

  const { data: created, error: insertError } = await supabase
    .from('materials')
    .insert({
      code,
      name,
      category: body.category ?? 'khac',
      size_spec: body.size_spec ? String(body.size_spec).trim() : null,
      color: body.color ? String(body.color).trim() : null,
      stock_unit: stockUnit,
      image_url: body.image_url ? String(body.image_url).trim() : null,
      min_stock_alert: minStockAlert,
      current_stock: 0, // Tồn kho chỉ thay đổi qua phiếu nhập / xuất / điều chỉnh
    })
    .select('*')
    .single();

  if (insertError) {
    const msg = insertError.code === '23505'
      ? `Mã vật liệu "${code}" đã tồn tại.`
      : insertError.message;
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // Chỉ Chủ mới được phép ghi giá vốn ban đầu vào material_costs
  if (profile.role === 'owner' && body.avg_cost !== undefined && body.avg_cost !== '') {
    const avgCost = Number(body.avg_cost);
    if (Number.isFinite(avgCost) && avgCost >= 0) {
      await supabase.from('material_costs').upsert({
        material_id: created.id,
        avg_cost: avgCost,
        last_import_price: avgCost,
      });
    }
  }

  await supabase.from('audit_logs').insert({
    actor_id: user.id,
    action: 'create',
    table_name: 'materials',
    record_id: created.id,
    summary: `Thêm vật liệu ${code} - ${name}`,
    new_data: { code, name, category: created.category, stock_unit: stockUnit },
  });

  return NextResponse.json(
    { material: sanitizeForRole(created, profile.role) },
    { status: 201 }
  );
}
