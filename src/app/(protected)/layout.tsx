import { AppShell } from '@/components/AppShell';
import { requireActiveSession } from '@/lib/auth';

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireActiveSession();

  return <AppShell profile={profile}>{children}</AppShell>;
}
