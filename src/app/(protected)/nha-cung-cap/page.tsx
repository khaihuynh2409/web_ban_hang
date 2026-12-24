import { SuppliersClient } from '@/components/SuppliersClient';
import { requireOwnerSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Supplier } from '@/types/database';

export default async function SuppliersPage() {
  await requireOwnerSession();
  const supabase = await createClient();

  const { data } = await supabase
    .from('suppliers')
    .select('*')
    .order('name', { ascending: true });

  return <SuppliersClient initialSuppliers={(data ?? []) as Supplier[]} />;
}
