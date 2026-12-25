import { MaterialCalculatorClient } from '@/components/MaterialCalculatorClient';
import { requireOwnerSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function MaterialCalculatorPage() {
  await requireOwnerSession();
  const supabase = await createClient();

  const [{ data: materials }, { data: settings }] = await Promise.all([
    supabase
      .from('materials')
      .select('id, code, name, stock_unit, material_costs(avg_cost)')
      .order('code', { ascending: true }),
    supabase.from('shop_settings').select('*').eq('id', 1).single(),
  ]);

  return (
    <MaterialCalculatorClient
      materials={(materials ?? []) as never[]}
      settings={
        (settings as {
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
