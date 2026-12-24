import { ProductsClient } from '@/components/ProductsClient';
import { requireActiveSession } from '@/lib/auth';
import { sanitizeForRole } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';

export default async function ProductsPage() {
  const { profile } = await requireActiveSession();
  const isOwner = profile.role === 'owner';
  const supabase = await createClient();

  const variantSelect = isOwner
    ? '*, product_variant_costs(*), variant_recipe_items(*, materials(id, code, name, stock_unit, current_stock, material_costs(avg_cost)))'
    : 'id, product_id, sku, size_label, wrist_size_cm, selling_price, is_active, variant_recipe_items(id, material_id, quantity, item_role, materials(id, code, name, stock_unit, current_stock))';

  const matSelect = isOwner
    ? 'id, code, name, category, stock_unit, material_costs(avg_cost)'
    : 'id, code, name, category, stock_unit';

  const [{ data: products }, { data: materials }, settingsRes] = await Promise.all([
    supabase.from('products').select(`*, product_variants(${variantSelect})`).order('code', { ascending: true }),
    supabase.from('materials').select(matSelect).order('code', { ascending: true }),
    isOwner
      ? supabase.from('shop_settings').select('*').eq('id', 1).single()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <ProductsClient
      isOwner={isOwner}
      initialProducts={sanitizeForRole(products ?? [], profile.role) as never[]}
      materials={sanitizeForRole(materials ?? [], profile.role) as never[]}
      settings={
        (settingsRes.data as {
          default_wastage_rate: number;
          hourly_labor_rate: number;
          min_margin_alert: number;
        } | null) ?? {
          default_wastage_rate: 0.03,
          hourly_labor_rate: 30000,
          min_margin_alert: 0.3,
        }
      }
    />
  );
}
