import { OrdersClient } from '@/components/OrdersClient';
import { requireActiveSession } from '@/lib/auth';
import { sanitizeForRole } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';

export default async function OrdersPage() {
  const { profile } = await requireActiveSession();
  const isOwner = profile.role === 'owner';
  const supabase = await createClient();

  const itemSelect = isOwner
    ? '*, order_item_costs(*), product_variants(sku, variant_recipe_items(quantity, item_role, materials(code, name, stock_unit)))'
    : 'id, order_id, variant_id, product_name_snapshot, size_label_snapshot, quantity, unit_selling_price, line_total, product_variants(sku, variant_recipe_items(quantity, item_role, materials(code, name, stock_unit)))';

  const [{ data: orders }, { data: variants }, { data: customers }] = await Promise.all([
    supabase
      .from('orders')
      .select(`*, order_items(${itemSelect})`)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('product_variants')
      .select('id, sku, size_label, selling_price, products(code, name)')
      .order('sku', { ascending: true }),
    supabase.from('customers').select('id, name, phone, address').order('name', { ascending: true }),
  ]);

  return (
    <OrdersClient
      isOwner={isOwner}
      initialOrders={sanitizeForRole(orders ?? [], profile.role) as never[]}
      variants={(variants ?? []) as never[]}
      customers={(customers ?? []) as never[]}
    />
  );
}
