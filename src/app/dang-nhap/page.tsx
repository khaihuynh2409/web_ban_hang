'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInErr) {
        if (signInErr.message.toLowerCase().includes('email not confirmed')) {
          setError('Email chưa được xác nhận. Vui lòng vào Supabase → Authentication → Users để xác nhận tài khoản.');
        } else if (signInErr.message.toLowerCase().includes('invalid login credentials')) {
          setError('Email hoặc mật khẩu không đúng.');
        } else {
          setError(`Lỗi đăng nhập: ${signInErr.message}`);
        }
        return;
      }

      if (signInData.user) {
        const { data: prof, error: profErr } = await supabase
          .from('profiles')
          .select('id, is_active')
          .eq('id', signInData.user.id)
          .maybeSingle();

        if (profErr) {
          setError(`Không đọc được bảng profiles: ${profErr.message} (Kiểm tra đã chạy file migration 0001_phase1_core.sql chưa).`);
          return;
        }
        if (!prof) {
          setError(`Đăng nhập đúng nhưng tài khoản chưa được thêm vào bảng profiles. UID của bạn là: ${signInData.user.id}`);
          return;
        }
        if (!prof.is_active) {
          setError('Tài khoản của bạn đang bị khóa (is_active = false).');
          return;
        }
      }

      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
        router.push('/xac-thuc-2-lop');
      } else {
        router.push('/');
      }
      router.refresh();
    } catch {
      setError('Không thể kết nối máy chủ xác thực.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#fafaf8]">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-stone-200 p-6 md:p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-900/10 text-[#1f4230] mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-stone-900">Đăng nhập nội bộ</h1>
          <p className="text-sm text-stone-500 mt-1">
            Quản lý Shop Vòng Tay Handmade
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="chu-shop@example.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4230]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4230]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#1f4230] hover:bg-[#173324] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}
