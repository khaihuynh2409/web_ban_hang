import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { id } = await context.params;
  const body = await req.json();

  const { data, error } = await auth.supabase.rpc('rpc_transition_order_status', {
    p_order_id: id,
    p_new_status: body.status,
    p_return_mode: body.return_mode ?? null,
    p_restock_packaging: Boolean(body.restock_packaging),
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ result: data });
}
