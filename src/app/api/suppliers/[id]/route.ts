import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Không có quyền truy cập.' }, { status: 403 });
  }

  const { id } = await context.params;
  const { data: history, error } = await auth.supabase
    .from('supplier_price_history')
    .select('*, materials(code, name, stock_unit)')
    .eq('supplier_id', id)
    .order('recorded_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ history: history ?? [] });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền sửa nhà cung cấp.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();

  const { data, error } = await auth.supabase
    .from('suppliers')
    .update({
      code: body.code ? String(body.code).trim().toUpperCase() : null,
      name: String(body.name ?? '').trim(),
      contact_name: body.contact_name ? String(body.contact_name).trim() : null,
      phone: body.phone ? String(body.phone).trim() : null,
      email: body.email ? String(body.email).trim() : null,
      address: body.address ? String(body.address).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ supplier: data });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền xóa nhà cung cấp.' }, { status: 403 });
  }

  const { id } = await context.params;
  const { error } = await auth.supabase.from('suppliers').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
