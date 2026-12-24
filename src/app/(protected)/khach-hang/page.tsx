import { CustomersClient } from '@/components/CustomersClient';
import { requireActiveSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function CustomersPage() {
  await requireActiveSession();
  const supabase = await createClient();

  const { data } = await supabase
    .from('customers')
    .select('*, orders(id, order_code, status, final_amount, created_at)')
    .order('created_at', { ascending: false });

  return <CustomersClient initialCustomers={(data ?? []) as never[]} />;
}
