import { InventoryClient } from '@/components/InventoryClient';
import { requireActiveSession } from '@/lib/auth';
import { sanitizeForRole } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/server';

export default async function InventoryPage() {
  const { profile } = await requireActiveSession();
  const isOwner = profile.role === 'owner';
  const supabase = await createClient();

  const matSelect = isOwner
    ? 'id, code, name, stock_unit, current_stock, material_costs(avg_cost)'
    : 'id, code, name, stock_unit, current_stock';

  const poSelect = isOwner
    ? '*, purchase_order_costs(*), purchase_order_items(*, materials(code, name, stock_unit), purchase_order_item_costs(*))'
    : 'id, po_code, import_date, supplier_name_snapshot, notes, created_at, purchase_order_items(id, material_id, purchase_unit, conversion_factor, purchase_qty, stock_qty, materials(code, name, stock_unit))';

  const [{ data: materials }, { data: supplierOptions }, { data: purchaseOrders }, { data: movements }] =
    await Promise.all([
      supabase.from('materials').select(matSelect).order('code', { ascending: true }),
      supabase.rpc('rpc_list_supplier_options'),
      supabase.from('purchase_orders').select(poSelect).order('created_at', { ascending: false }).limit(30),
      supabase
        .from('stock_movements')
        .select('*, materials(code, name, stock_unit)')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

  return (
    <InventoryClient
      isOwner={isOwner}
      materials={sanitizeForRole(materials ?? [], profile.role) as never[]}
      suppliers={(supplierOptions ?? []) as { id: string; name: string }[]}
      initialPurchaseOrders={sanitizeForRole(purchaseOrders ?? [], profile.role) as never[]}
      initialMovements={(movements ?? []) as never[]}
    />
  );
}
