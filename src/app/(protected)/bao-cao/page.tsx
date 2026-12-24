import { ReportsClient } from '@/components/ReportsClient';
import { requireOwnerSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function ReportsPage() {
  await requireOwnerSession();
  const supabase = await createClient();

  const [{ data: orders }, { data: expenses }, { data: materials }] = await Promise.all([
    supabase
      .from('orders')
      .select('*, order_items(*, order_item_costs(*))')
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false }),
    supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
    supabase
      .from('materials')
      .select('id, code, name, stock_unit, current_stock, updated_at, material_costs(avg_cost)')
      .order('updated_at', { ascending: true }),
  ]);

  return (
    <ReportsClient
      orders={(orders ?? []) as never[]}
      expenses={(expenses ?? []) as never[]}
      materials={(materials ?? []) as never[]}
    />
  );
}
