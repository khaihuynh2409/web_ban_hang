import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export async function getApiAuthContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.is_active) {
    return {
      error: NextResponse.json({ error: 'Tài khoản không hoạt động hoặc chưa được cấp quyền.' }, { status: 403 }),
    };
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
    return {
      error: NextResponse.json({ error: 'Yêu cầu hoàn tất xác thực 2 lớp (2FA).' }, { status: 403 }),
    };
  }

  return {
    supabase,
    user,
    profile: profile as Profile,
  };
}
