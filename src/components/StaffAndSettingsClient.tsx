'use client';

import { useState } from 'react';
import { Settings, UserPlus } from 'lucide-react';
import type { Profile, ShopSettings } from '@/types/database';

interface StaffAndSettingsClientProps {
  currentUserId: string;
  initialProfiles: Profile[];
  initialSettings: ShopSettings;
}

export function StaffAndSettingsClient({
  currentUserId,
  initialProfiles,
  initialSettings,
}: StaffAndSettingsClientProps) {
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [staffMsg, setStaffMsg] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [shopName, setShopName] = useState(initialSettings.shop_name);
  const [wastagePct, setWastagePct] = useState(
    String(Number(initialSettings.default_wastage_rate) * 100)
  );
  const [hourlyRate, setHourlyRate] = useState(String(initialSettings.hourly_labor_rate));
  const [minMarginPct, setMinMarginPct] = useState(
    String(Number(initialSettings.min_margin_alert) * 100)
  );
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setStaffMsg(null);
    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStaffMsg(json.error || 'Lỗi tạo tài khoản.');
        return;
      }
      setProfiles((prev) => [...prev, json.profile]);
      setFullName('');
      setEmail('');
      setPassword('');
      setStaffMsg('Đã tạo tài khoản nhân viên thành công!');
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(p: Profile) {
    const res = await fetch('/api/staff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, is_active: !p.is_active }),
    });
    if (res.ok) {
      const json = await res.json();
      setProfiles((prev) => prev.map((x) => (x.id === p.id ? json.profile : x)));
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shop_name: shopName,
          default_wastage_rate: Number(wastagePct) / 100,
          hourly_labor_rate: Number(hourlyRate),
          min_margin_alert: Number(minMarginPct) / 100,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSettingsMsg(json.error || 'Không thể lưu cài đặt.');
        return;
      }
      setSettingsMsg('Đã lưu thông số tính giá vốn mặc định.');
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Nhân sự & Cài đặt shop</h2>
        <p className="text-sm text-stone-500">
          Tạo tài khoản nhân viên (bị chặn truy cập giá vốn/lời lỗ ở tầng CSDL) và cấu hình tham số giá vốn.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tạo tài khoản nhân viên */}
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#1f4230]" />
            <h3 className="text-base font-bold text-stone-900">Tạo tài khoản nhân viên</h3>
          </div>

          <form onSubmit={handleCreateStaff} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Họ tên *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Nguyễn Văn A"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nhanvien@example.com"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Mật khẩu (tối thiểu 8 ký tự) *
              </label>
              <input
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>

            {staffMsg && (
              <p className="text-xs font-medium text-[#1f4230] bg-emerald-50 p-2.5 rounded-lg">
                {staffMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
            >
              {creating ? 'Đang tạo...' : 'Tạo nhân viên'}
            </button>
          </form>

          <div className="pt-3 border-t border-stone-200 space-y-2">
            <h4 className="text-xs font-semibold text-stone-500 uppercase">Danh sách tài khoản</h4>
            {profiles.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0 text-sm"
              >
                <div>
                  <p className="font-semibold text-stone-900">
                    {p.full_name || p.email}{' '}
                    <span className="text-xs font-normal text-stone-500">
                      ({p.role === 'owner' ? 'Chủ shop' : 'Nhân viên'})
                    </span>
                  </p>
                  <p className="text-xs text-stone-500">{p.email}</p>
                </div>
                {p.id !== currentUserId && (
                  <button
                    onClick={() => toggleActive(p)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      p.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {p.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Cài đặt tham số giá vốn */}
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#1f4230]" />
            <h3 className="text-base font-bold text-stone-900">Tham số giá vốn & Cảnh báo</h3>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Tên shop</label>
              <input
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Tỷ lệ hao hụt mặc định (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="99"
                  value={wastagePct}
                  onChange={(e) => setWastagePct(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Đơn giá công / giờ (đ)
                </label>
                <input
                  type="number"
                  min="0"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Ngưỡng cảnh báo biên lãi thấp (%)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="99"
                value={minMarginPct}
                onChange={(e) => setMinMarginPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
              />
            </div>

            {settingsMsg && (
              <p className="text-xs font-medium text-[#1f4230] bg-emerald-50 p-2.5 rounded-lg">
                {settingsMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
            >
              {savingSettings ? 'Đang lưu...' : 'Lưu cài đặt'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
