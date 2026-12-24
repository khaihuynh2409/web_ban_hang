import { MaterialsClient } from '@/components/MaterialsClient';
import { requireActiveSession } from '@/lib/auth';
import { sanitizeForRole } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';
import type { MaterialWithOptionalCost } from '@/types/database';

export default async function MaterialsPage() {
  const { profile } = await requireActiveSession();
  const isOwner = profile.role === 'owner';
  const supabase = await createClient();

  const selectQuery = isOwner
    ? '*, material_costs(avg_cost, last_import_price, updated_at)'
    : 'id, code, name, category, size_spec, color, stock_unit, image_url, min_stock_alert, current_stock, is_active, created_at, updated_at';

  const { data } = await supabase
    .from('materials')
    .select(selectQuery)
    .order('code', { ascending: true });

  const materials = sanitizeForRole(
    (data ?? []) as unknown as MaterialWithOptionalCost[],
    profile.role
  );

  return <MaterialsClient initialMaterials={materials} isOwner={isOwner} />;
}
