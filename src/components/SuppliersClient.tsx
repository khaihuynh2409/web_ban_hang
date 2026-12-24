'use client';

import { useState } from 'react';
import { History, Pencil, Phone, Plus, Trash2, X } from 'lucide-react';
import { formatDateVN, formatUnitVnd } from '@/lib/format';
import type { Supplier } from '@/types/database';

interface PriceHistoryRow {
  id: string;
  unit_price: number;
  effective_unit_price: number;
  purchase_unit: string;
  conversion_factor: number;
  recorded_at: string;
  notes: string | null;
  materials?: { code: string; name: string; stock_unit: string } | null;
}

const emptyForm = {
  id: '',
  code: '',
  name: '',
  contact_name: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

export function SuppliersClient({ initialSuppliers }: { initialSuppliers: Supplier[] }) {
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [historySupplier, setHistorySupplier] = useState<Supplier | null>(null);
  const [historyRows, setHistoryRows] = useState<PriceHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  async function reload() {
    const res = await fetch('/api/suppliers');
    if (res.ok) {
      const json = await res.json();
      setSuppliers(json.suppliers ?? []);
    }
  }

  function openCreate() {
    setForm(emptyForm);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(s: Supplier) {
    setForm({
      id: s.id,
      code: s.code ?? '',
      name: s.name,
      contact_name: s.contact_name ?? '',
      phone: s.phone ?? '',
      email: s.email ?? '',
      address: s.address ?? '',
      notes: s.notes ?? '',
    });
    setError(null);
    setModalOpen(true);
  }

  async function openHistory(s: Supplier) {
    setHistorySupplier(s);
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/suppliers/${s.id}`);
      const json = await res.json();
      setHistoryRows(json.history ?? []);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const url = form.id ? `/api/suppliers/${form.id}` : '/api/suppliers';
      const method = form.id ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Không thể lưu nhà cung cấp.');
        return;
      }

      await reload();
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: Supplier) {
    if (!window.confirm(`Xóa nhà cung cấp "${s.name}"?`)) return;
    const res = await fetch(`/api/suppliers/${s.id}`, { method: 'DELETE' });
    if (res.ok) await reload();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Nhà cung cấp</h2>
          <p className="text-sm text-stone-500">
            Quản lý thông tin liên hệ, ghi chú và lịch sử giá nhập (chỉ Chủ shop xem).
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f4230] hover:bg-[#173324] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm nhà cung cấp</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {suppliers.length === 0 ? (
          <div className="col-span-full p-8 text-center bg-white rounded-xl border border-stone-200 text-stone-500 text-sm">
            Chưa có nhà cung cấp nào.
          </div>
        ) : (
          suppliers.map((s) => (
            <div key={s.id} className="bg-white p-4 rounded-xl border border-stone-200 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  {s.code && (
                    <span className="text-xs font-mono font-semibold text-[#1f4230]">{s.code}</span>
                  )}
                  <h3 className="text-base font-bold text-stone-900">{s.name}</h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openHistory(s)}
                    className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                    title="Lịch sử giá nhập"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openEdit(s)}
                    className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                    title="Sửa"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(s)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                    title="Xóa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-stone-600 space-y-1">
                {s.contact_name && <p>Người liên hệ: {s.contact_name}</p>}
                {s.phone && (
                  <p className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {s.phone}
                  </p>
                )}
                {s.address && <p>Địa chỉ: {s.address}</p>}
                {s.notes && <p className="text-stone-500 italic">Ghi chú: {s.notes}</p>}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal Thêm / Sửa NCC */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="text-base font-bold text-stone-900">
                {form.id ? 'Sửa nhà cung cấp' : 'Thêm nhà cung cấp'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Mã NCC</label>
                  <input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="NCC01"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Tên nhà cung cấp *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Người liên hệ
                  </label>
                  <input
                    value={form.contact_name}
                    onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Số điện thoại
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Địa chỉ</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Ghi chú</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                  {error}
                </div>
              )}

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
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lịch sử giá nhập */}
      {historySupplier && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="text-base font-bold text-stone-900">
                Lịch sử giá nhập • {historySupplier.name}
              </h3>
              <button
                onClick={() => setHistorySupplier(null)}
                className="p-1 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5">
              {historyLoading ? (
                <p className="text-sm text-stone-500">Đang tải...</p>
              ) : historyRows.length === 0 ? (
                <p className="text-sm text-stone-500">
                  Chưa có lịch sử nhập hàng từ nhà cung cấp này (sẽ tự ghi nhận khi tạo phiếu nhập ở Giai đoạn 2).
                </p>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th className="py-2">Ngày</th>
                      <th className="py-2">Vật liệu</th>
                      <th className="py-2 text-right">Đơn giá sau phí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {historyRows.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2">{formatDateVN(row.recorded_at)}</td>
                        <td className="py-2">
                          {row.materials?.code} - {row.materials?.name}
                        </td>
                        <td className="py-2 text-right font-semibold text-[#1f4230]">
                          {formatUnitVnd(
                            row.effective_unit_price,
                            row.materials?.stock_unit
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
