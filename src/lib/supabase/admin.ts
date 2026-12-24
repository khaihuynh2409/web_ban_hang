import { createClient } from '@supabase/supabase-js';

/**
 * Admin client sử dụng SUPABASE_SERVICE_ROLE_KEY.
 * CHỈ dùng ở Server Route / Server Action sau khi đã xác thực quyền Chủ (owner).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Thiếu biến môi trường NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY.');
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
