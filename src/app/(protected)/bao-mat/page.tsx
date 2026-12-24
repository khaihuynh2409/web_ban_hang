import { SecurityMfaClient } from '@/components/SecurityMfaClient';
import { requireActiveSession } from '@/lib/auth';

export default async function SecurityPage() {
  const { profile } = await requireActiveSession();

  return <SecurityMfaClient email={profile.email} />;
}
