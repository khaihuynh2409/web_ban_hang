'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function VerifyMfaPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: factorsData, error: listErr } = await supabase.auth.mfa.listFactors();
      if (listErr) {
        setError('Không lấy được thông tin xác thực 2 lớp.');
        return;
      }

      const totpFactor = factorsData.totp.find((f) => f.status === 'verified');
      if (!totpFactor) {
        router.push('/');
        return;
      }

      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId: totpFactor.id,
        code: code.trim(),
      });

      if (verifyErr) {
        setError('Mã xác thực 6 số không đúng hoặc đã hết hạn.');
        return;
      }

      router.push('/');
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/dang-nhap');
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#fafaf8]">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-stone-200 p-6 md:p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-900/10 text-[#1f4230] mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-stone-900">Xác thực 2 lớp (2FA)</h1>
          <p className="text-sm text-stone-500 mt-1">
            Nhập mã 6 số từ ứng dụng Google Authenticator / Authy
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            className="w-full text-center tracking-[0.5em] text-2xl font-bold py-3 rounded-lg border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#1f4230]"
          />

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || code.length < 6}
            className="w-full py-2.5 rounded-lg bg-[#1f4230] hover:bg-[#173324] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Đang kiểm tra...' : 'Xác nhận'}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2 text-sm text-stone-500 hover:text-stone-800 cursor-pointer"
          >
            Quay lại đăng nhập
          </button>
        </form>
      </div>
    </div>
  );
}
