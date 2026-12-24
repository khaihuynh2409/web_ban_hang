import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export interface AuthContext {
  userId: string;
  email: string;
  profile: Profile;
  needsMfaVerification: boolean;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.is_active) {
    return null;
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const needsMfaVerification =
    aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2';

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile: profile as Profile,
    needsMfaVerification,
  };
}

export async function requireActiveSession(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/dang-nhap');
  }
  if (ctx.needsMfaVerification) {
    redirect('/xac-thuc-2-lop');
  }
  return ctx;
}

export async function requireOwnerSession(): Promise<AuthContext> {
  const ctx = await requireActiveSession();
  if (ctx.profile.role !== 'owner') {
    redirect('/vat-lieu');
  }
  return ctx;
}
