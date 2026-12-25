'use client';

import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import { PasswordInput } from '@/components/PasswordInput';
import { createClient } from '@/lib/supabase/client';

interface MfaFactor {
  id: string;
  friendly_name?: string;
  status: string;
}

export function SecurityMfaClient({ email }: { email: string }) {
  const [factors, setFactors] = useState<MfaFactor[]>([]);
  const [loading, setLoading] = useState(true);

  const [enrollingFactorId, setEnrollingFactorId] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [mfaMessage, setMfaMessage] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  async function refreshFactors() {
    const supabase = createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors((data?.totp ?? []) as MfaFactor[]);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.mfa.listFactors().then(({ data }) => {
      if (!active) return;
      setFactors((data?.totp ?? []) as MfaFactor[]);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const verifiedFactors = factors.filter((f) => f.status === 'verified');

  async function startEnroll() {
    setMfaError(null);
    setMfaMessage(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Authenticator (${email})`,
    });

    if (error || !data) {
      setMfaError(error?.message ?? 'Không thể khởi tạo 2FA.');
      return;
    }

    setEnrollingFactorId(data.id);
    setQrSvg(data.totp.qr_code);
    setSecret(data.totp.secret);
  }

  async function confirmEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollingFactorId) return;
    setMfaError(null);
    const supabase = createClient();

    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollingFactorId,
      code: verifyCode.trim(),
    });

    if (error) {
      setMfaError('Mã 6 số không đúng. Vui lòng thử lại.');
      return;
    }

    setEnrollingFactorId(null);
    setQrSvg(null);
    setSecret(null);
    setVerifyCode('');
    setMfaMessage('Đã bật xác thực 2 lớp (2FA) thành công!');
    await refreshFactors();
  }

  async function disableFactor(factorId: string) {
    if (!window.confirm('Tắt xác thực 2 lớp (2FA) cho thiết bị này?')) return;
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) {
      setMfaError(error.message);
      return;
    }
    setMfaMessage('Đã tắt xác thực 2 lớp.');
    await refreshFactors();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwMessage(null);
    if (newPassword.length < 8) {
      setPwError('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Mật khẩu xác nhận không khớp.');
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPwError(error.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPwMessage('Đã đổi mật khẩu thành công!');
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Bảo mật & Xác thực 2 lớp (2FA)</h2>
        <p className="text-sm text-stone-500">
          Bảo vệ tài khoản bằng Google Authenticator / Authy và đổi mật khẩu định kỳ.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 2FA */}
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#1f4230]" />
            <h3 className="text-base font-bold text-stone-900">Xác thực 2 lớp (TOTP)</h3>
          </div>

          {loading ? (
            <p className="text-sm text-stone-500">Đang kiểm tra trạng thái...</p>
          ) : verifiedFactors.length > 0 ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                Tài khoản đã bật xác thực 2 lớp.
              </div>
              {verifiedFactors.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-stone-200 text-sm"
                >
                  <span>{f.friendly_name || 'Ứng dụng Authenticator'}</span>
                  <button
                    onClick={() => disableFactor(f.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>Tắt 2FA</span>
                  </button>
                </div>
              ))}
            </div>
          ) : qrSvg ? (
            <form onSubmit={confirmEnroll} className="space-y-3">
              <p className="text-xs text-stone-600">
                1. Mở Google Authenticator hoặc Authy và quét mã QR bên dưới:
              </p>
              <div className="flex justify-center p-3 bg-stone-50 rounded-lg border border-stone-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrSvg} alt="QR 2FA" className="w-44 h-44" />
              </div>
              {secret && (
                <p className="text-xs text-stone-500 break-all">
                  Hoặc nhập mã thủ công: <code className="font-mono font-semibold">{secret}</code>
                </p>
              )}
              <p className="text-xs text-stone-600">
                2. Nhập mã 6 số hiển thị trên ứng dụng để hoàn tất:
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-center tracking-widest font-bold"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
              >
                Xác nhận kích hoạt 2FA
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-stone-600">
                Tài khoản hiện chưa bật 2FA. Nên bật 2FA cho tài khoản Chủ shop để bảo vệ dữ liệu giá vốn và doanh thu.
              </p>
              <button
                onClick={startEnroll}
                className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
              >
                Bật xác thực 2 lớp
              </button>
            </div>
          )}

          {mfaMessage && (
            <p className="text-xs font-medium text-[#1f4230] bg-emerald-50 p-2.5 rounded-lg">
              {mfaMessage}
            </p>
          )}
          {mfaError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 p-2.5 rounded-lg">
              {mfaError}
            </p>
          )}
        </div>

        {/* Đổi mật khẩu */}
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#1f4230]" />
            <h3 className="text-base font-bold text-stone-900">Đổi mật khẩu</h3>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Mật khẩu mới (tối thiểu 8 ký tự)
              </label>
              <PasswordInput
                required
                minLength={8}
                value={newPassword}
                onChange={setNewPassword}
                placeholder="Nhập mật khẩu mới"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Xác nhận mật khẩu mới
              </label>
              <PasswordInput
                required
                minLength={8}
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Nhập lại mật khẩu mới"
              />
            </div>

            {pwMessage && (
              <p className="text-xs font-medium text-[#1f4230] bg-emerald-50 p-2.5 rounded-lg">
                {pwMessage}
              </p>
            )}
            {pwError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 p-2.5 rounded-lg">
                {pwError}
              </p>
            )}

            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
            >
              Cập nhật mật khẩu
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
