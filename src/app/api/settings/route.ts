import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới xem được cài đặt tài chính.' }, { status: 403 });
  }

  const { data, error } = await auth.supabase
    .from('shop_settings')
    .select('*')
    .eq('id', 1)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ settings: data });
}

export async function PATCH(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền sửa cài đặt.' }, { status: 403 });
  }

  const body = await req.json();
  const defaultWastageRate = Number(body.default_wastage_rate);
  const hourlyLaborRate = Number(body.hourly_labor_rate);
  const minMarginAlert = Number(body.min_margin_alert);

  if (
    !Number.isFinite(defaultWastageRate) ||
    defaultWastageRate < 0 ||
    defaultWastageRate >= 1 ||
    !Number.isFinite(hourlyLaborRate) ||
    hourlyLaborRate < 0 ||
    !Number.isFinite(minMarginAlert) ||
    minMarginAlert < 0 ||
    minMarginAlert >= 1
  ) {
    return NextResponse.json({ error: 'Thông số cài đặt không hợp lệ.' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('shop_settings')
    .update({
      shop_name: String(body.shop_name ?? 'Shop Vòng Tay Handmade').trim(),
      default_wastage_rate: defaultWastageRate,
      hourly_labor_rate: hourlyLaborRate,
      min_margin_alert: minMarginAlert,
    })
    .eq('id', 1)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ settings: data });
}
