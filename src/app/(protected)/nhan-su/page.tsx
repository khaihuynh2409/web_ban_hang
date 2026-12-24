import { StaffAndSettingsClient } from '@/components/StaffAndSettingsClient';
import { requireOwnerSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Profile, ShopSettings } from '@/types/database';

export default async function StaffAndSettingsPage() {
  const { userId } = await requireOwnerSession();
  const supabase = await createClient();

  const [{ data: profiles }, { data: settings }] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: true }),
    supabase.from('shop_settings').select('*').eq('id', 1).single(),
  ]);

  return (
    <StaffAndSettingsClient
      currentUserId={userId}
      initialProfiles={(profiles ?? []) as Profile[]}
      initialSettings={
        (settings as ShopSettings) ?? {
          id: 1,
          shop_name: 'Shop Vòng Tay Handmade',
          default_wastage_rate: 0.03,
          hourly_labor_rate: 30000,
          min_margin_alert: 0.3,
          updated_at: new Date().toISOString(),
        }
      }
    />
  );
}
