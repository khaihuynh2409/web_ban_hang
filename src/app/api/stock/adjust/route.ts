import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const body = await req.json();
  const { data, error } = await auth.supabase.rpc('rpc_adjust_stock', {
    p_material_id: body.material_id,
    p_movement_type: body.movement_type,
    p_quantity_delta: Number(body.quantity_delta),
    p_reason: body.reason,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ result: data });
}
