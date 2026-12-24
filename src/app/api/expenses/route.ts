import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới xem được chi phí.' }, { status: 403 });
  }

  const { data, error } = await auth.supabase
    .from('expenses')
    .select('*')
    .order('expense_date', { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ expenses: data ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới được ghi chi phí.' }, { status: 403 });
  }

  const body = await req.json();
  const amount = Number(body.amount);
  const description = String(body.description ?? '').trim();
  if (!Number.isFinite(amount) || amount < 0 || !description) {
    return NextResponse.json({ error: 'Vui lòng nhập số tiền hợp lệ và mô tả chi phí.' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('expenses')
    .insert({
      expense_date: body.expense_date || new Date().toISOString().slice(0, 10),
      category: body.category || 'other',
      amount,
      description,
      created_by: auth.user.id,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ expense: data }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới được xóa chi phí.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Thiếu ID chi phí.' }, { status: 400 });

  const { error } = await auth.supabase.from('expenses').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
