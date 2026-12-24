import { ExpensesClient } from '@/components/ExpensesClient';
import { requireOwnerSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function ExpensesPage() {
  await requireOwnerSession();
  const supabase = await createClient();

  const { data } = await supabase
    .from('expenses')
    .select('*')
    .order('expense_date', { ascending: false })
    .limit(100);

  return <ExpensesClient initialExpenses={(data ?? []) as never[]} />;
}
