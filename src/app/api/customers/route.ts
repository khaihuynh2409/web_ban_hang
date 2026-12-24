import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { data, error } = await auth.supabase
    .from('customers')
    .select('*, orders(id, order_code, status, final_amount, created_at)')
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ customers: data ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const body = await req.json();
  const name = String(body.name ?? '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Vui lòng nhập tên khách hàng.' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('customers')
    .insert({
      name,
      phone: body.phone ? String(body.phone).trim() : null,
      zalo_or_fb: body.zalo_or_fb ? String(body.zalo_or_fb).trim() : null,
      wrist_size_cm: body.wrist_size_cm ? Number(body.wrist_size_cm) : null,
      address: body.address ? String(body.address).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ customer: data }, { status: 201 });
}
