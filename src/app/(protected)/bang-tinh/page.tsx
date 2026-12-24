import { CalculatorClient } from '@/components/CalculatorClient';
import { requireActiveSession } from '@/lib/auth';
import { sanitizeForRole } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';

export default async function CalculatorPage() {
  const { profile } = await requireActiveSession();
  const isOwner = profile.role === 'owner';
  const supabase = await createClient();

  const variantSelect = isOwner
    ? '*, product_variant_costs(*), variant_recipe_items(*, materials(id, code, name, stock_unit, current_stock, material_costs(avg_cost)))'
    : 'id, product_id, sku, size_label, selling_price, variant_recipe_items(id, material_id, quantity, item_role, materials(id, code, name, stock_unit, current_stock))';

  const [{ data: products }, settingsRes] = await Promise.all([
    supabase.from('products').select(`id, code, name, product_variants(${variantSelect})`).order('code', { ascending: true }),
    isOwner
      ? supabase.from('shop_settings').select('*').eq('id', 1).single()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <CalculatorClient
      isOwner={isOwner}
      products={sanitizeForRole(products ?? [], profile.role) as never[]}
      settings={
        (settingsRes.data as {
          default_wastage_rate: number;
          hourly_labor_rate: number;
        } | null) ?? {
          default_wastage_rate: 0.03,
          hourly_labor_rate: 30000,
        }
      }
    />
  );
}
