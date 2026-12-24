'use client';

import { useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { formatDateVN, formatVnd } from '@/lib/format';

interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  zalo_or_fb: string | null;
  wrist_size_cm: number | null;
  address: string | null;
  notes: string | null;
  orders?: {
    id: string;
    order_code: string;
    status: string;
    final_amount: number;
    created_at: string;
  }[];
}

export function CustomersClient({ initialCustomers }: { initialCustomers: CustomerRow[] }) {
  const [customers, setCustomers] = useState<CustomerRow[]>(initialCustomers);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [zaloOrFb, setZaloOrFb] = useState('');
  const [wristSize, setWristSize] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? '').toLowerCase().includes(q) ||
      (c.zalo_or_fb ?? '').toLowerCase().includes(q)
    );
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        phone,
        zalo_or_fb: zaloOrFb,
        wrist_size_cm: wristSize ? Number(wristSize) : null,
        address,
        notes,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setCustomers((prev) => [{ ...json.customer, orders: [] }, ...prev]);
      setName('');
      setPhone('');
      setZaloOrFb('');
      setWristSize('');
      setAddress('');
      setNotes('');
      setModalOpen(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Khách hàng</h2>
          <p className="text-sm text-stone-500">
            Lưu thông tin liên hệ, size cổ tay và lịch sử mua hàng.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm khách hàng</span>
        </button>
      </div>

      <div className="relative bg-white rounded-xl border border-stone-200 p-3">
        <Search className="w-4 h-4 text-stone-400 absolute left-6 top-6" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên, số điện thoại, Zalo/Facebook..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((c) => (
          <div key={c.id} className="bg-white p-4 rounded-xl border border-stone-200 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900">{c.name}</h3>
                <p className="text-xs text-stone-500">
                  {[c.phone, c.zalo_or_fb].filter(Boolean).join(' • ') || 'Chưa có SĐT/Zalo'}
                </p>
              </div>
              {c.wrist_size_cm && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#1f4230] text-xs font-semibold">
                  Cổ tay {c.wrist_size_cm} cm
                </span>
              )}
            </div>
            {c.address && <p className="text-xs text-stone-600">Địa chỉ: {c.address}</p>}
            {c.notes && <p className="text-xs text-stone-500 italic">Ghi chú: {c.notes}</p>}
            <div className="pt-2 border-t border-stone-100">
              <p className="text-xs font-semibold text-stone-700 mb-1">
                Lịch sử mua ({c.orders?.length ?? 0} đơn)
              </p>
              {(c.orders ?? []).slice(0, 3).map((o) => (
                <div key={o.id} className="flex justify-between text-xs text-stone-600">
                  <span>
                    {o.order_code} ({formatDateVN(o.created_at)})
                  </span>
                  <span className="font-semibold">{formatVnd(o.final_amount)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="font-bold text-stone-900">Thêm khách hàng</h3>
              <button onClick={() => setModalOpen(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Tên khách *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Số điện thoại</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Size cổ tay (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={wristSize}
                    onChange={(e) => setWristSize(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Zalo / Facebook</label>
                <input
                  value={zaloOrFb}
                  onChange={(e) => setZaloOrFb(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Địa chỉ giao hàng</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Ghi chú</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
