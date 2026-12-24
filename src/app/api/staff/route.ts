import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET() {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền xem danh sách nhân sự.' }, { status: 403 });
  }

  const { data, error } = await auth.supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ profiles: data ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền tạo tài khoản nhân viên.' }, { status: 403 });
  }

  const body = await req.json();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const fullName = String(body.full_name ?? '').trim();

  if (!email || password.length < 8 || !fullName) {
    return NextResponse.json(
      { error: 'Vui lòng nhập Họ tên, Email hợp lệ và Mật khẩu tối thiểu 8 ký tự.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (authErr || !createdUser.user) {
    return NextResponse.json(
      { error: authErr?.message ?? 'Không thể tạo tài khoản nhân viên.' },
      { status: 400 }
    );
  }

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .insert({
      id: createdUser.user.id,
      email,
      full_name: fullName,
      role: 'staff',
      is_active: true,
    })
    .select('*')
    .single();

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 400 });
  }

  return NextResponse.json({ profile }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  if (auth.profile.role !== 'owner') {
    return NextResponse.json({ error: 'Chỉ Chủ shop mới có quyền cập nhật nhân sự.' }, { status: 403 });
  }

  const body = await req.json();
  const id = String(body.id ?? '');
  if (!id || id === auth.user.id) {
    return NextResponse.json({ error: 'Không thể tự khóa tài khoản Chủ đang đăng nhập.' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('profiles')
    .update({ is_active: Boolean(body.is_active) })
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ profile: data });
}
