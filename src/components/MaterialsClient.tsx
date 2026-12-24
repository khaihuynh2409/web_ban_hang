'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Image as ImageIcon, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { formatNumberVN, formatUnitVnd } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import {
  MATERIAL_CATEGORY_LABELS,
  type MaterialCategory,
  type MaterialWithOptionalCost,
} from '@/types/database';

interface MaterialsClientProps {
  initialMaterials: MaterialWithOptionalCost[];
  isOwner: boolean;
}

const emptyForm = {
  id: '',
  code: '',
  name: '',
  category: 'hat' as MaterialCategory,
  size_spec: '',
  color: '',
  stock_unit: 'viên',
  min_stock_alert: '0',
  image_url: '',
  avg_cost: '',
};

export function MaterialsClient({ initialMaterials, isOwner }: MaterialsClientProps) {
  const [materials, setMaterials] = useState<MaterialWithOptionalCost[]>(initialMaterials);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (onlyLowStock && Number(m.current_stock) > Number(m.min_stock_alert)) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.color ?? '').toLowerCase().includes(q)
      );
    });
  }, [materials, search, categoryFilter, onlyLowStock]);

  async function reloadMaterials() {
    const res = await fetch('/api/materials');
    if (res.ok) {
      const json = await res.json();
      setMaterials(json.materials ?? []);
    }
  }

  function openCreate() {
    setForm(emptyForm);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(m: MaterialWithOptionalCost) {
    setForm({
      id: m.id,
      code: m.code,
      name: m.name,
      category: m.category,
      size_spec: m.size_spec ?? '',
      color: m.color ?? '',
      stock_unit: m.stock_unit,
      min_stock_alert: String(m.min_stock_alert ?? 0),
      image_url: m.image_url ?? '',
      avg_cost: isOwner && m.material_costs ? String(m.material_costs.avg_cost) : '',
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      const supabase = createClient();
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('material-images')
        .upload(path, file, { upsert: false });

      if (upErr) {
        setError(`Lỗi tải ảnh: ${upErr.message}`);
        return;
      }

      const { data } = supabase.storage.from('material-images').getPublicUrl(path);
      setForm((prev) => ({ ...prev, image_url: data.publicUrl }));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload: Record<string, unknown> = {
        code: form.code,
        name: form.name,
        category: form.category,
        size_spec: form.size_spec,
        color: form.color,
        stock_unit: form.stock_unit,
        min_stock_alert: Number(form.min_stock_alert || 0),
        image_url: form.image_url,
      };
      if (isOwner && form.avg_cost !== '') {
        payload.avg_cost = Number(form.avg_cost);
      }

      const url = form.id ? `/api/materials/${form.id}` : '/api/materials';
      const method = form.id ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Không thể lưu vật liệu.');
        return;
      }

      await reloadMaterials();
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(m: MaterialWithOptionalCost) {
    if (!isOwner) return;
    if (!window.confirm(`Xóa vật liệu "${m.code} - ${m.name}"?`)) return;

    const res = await fetch(`/api/materials/${m.id}`, { method: 'DELETE' });
    if (res.ok) {
      await reloadMaterials();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Danh mục Vật liệu</h2>
          <p className="text-sm text-stone-500">
            Quản lý hạt, đá, dây, charm, phụ kiện, bao bì và mức tồn tối thiểu.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f4230] hover:bg-[#173324] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm vật liệu</span>
        </button>
      </div>

      {/* Bộ lọc */}
      <div className="bg-white p-3 rounded-xl border border-stone-200 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã, tên vật liệu hoặc màu..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4230]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
        >
          <option value="all">Tất cả loại</option>
          {Object.entries(MATERIAL_CATEGORY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-stone-200 text-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyLowStock}
            onChange={(e) => setOnlyLowStock(e.target.checked)}
            className="rounded"
          />
          <span>Chỉ hiện sắp hết</span>
        </label>
      </div>

      {/* Bảng Desktop */}
      <div className="hidden md:block bg-white rounded-xl border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold">
            <tr>
              <th className="px-4 py-3">Ảnh</th>
              <th className="px-4 py-3">Mã</th>
              <th className="px-4 py-3">Tên vật liệu</th>
              <th className="px-4 py-3">Loại</th>
              <th className="px-4 py-3">Cỡ / Màu</th>
              <th className="px-4 py-3 text-right">Tồn hiện tại</th>
              <th className="px-4 py-3 text-right">Tồn tối thiểu</th>
              {isOwner && <th className="px-4 py-3 text-right">Giá bình quân</th>}
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={isOwner ? 9 : 8} className="px-4 py-8 text-center text-stone-500">
                  Chưa có vật liệu phù hợp.
                </td>
              </tr>
            ) : (
              filtered.map((m) => {
                const isLow = Number(m.current_stock) <= Number(m.min_stock_alert);
                return (
                  <tr key={m.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-2.5">
                      {m.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.image_url}
                          alt={m.name}
                          className="w-10 h-10 rounded-lg object-cover border border-stone-200"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-stone-100 flex items-center justify-center text-stone-400">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-stone-800">{m.code}</td>
                    <td className="px-4 py-2.5 font-medium text-stone-900">{m.name}</td>
                    <td className="px-4 py-2.5 text-stone-600">
                      {MATERIAL_CATEGORY_LABELS[m.category]}
                    </td>
                    <td className="px-4 py-2.5 text-stone-600">
                      {[m.size_spec, m.color].filter(Boolean).join(' • ') || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      <span className={isLow ? 'text-amber-700' : 'text-stone-900'}>
                        {formatNumberVN(m.current_stock)} {m.stock_unit}
                      </span>
                      {isLow && (
                        <AlertTriangle className="w-3.5 h-3.5 inline ml-1 text-amber-600" />
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right text-stone-600">
                      {formatNumberVN(m.min_stock_alert)} {m.stock_unit}
                    </td>
                    {isOwner && (
                      <td className="px-4 py-2.5 text-right font-medium text-[#1f4230]">
                        {m.material_costs
                          ? formatUnitVnd(m.material_costs.avg_cost, m.stock_unit)
                          : '—'}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                          title="Sửa"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {isOwner && (
                          <button
                            onClick={() => handleDelete(m)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Danh sách Mobile */}
      <div className="md:hidden space-y-2.5">
        {filtered.map((m) => {
          const isLow = Number(m.current_stock) <= Number(m.min_stock_alert);
          return (
            <div key={m.id} className="bg-white p-3.5 rounded-xl border border-stone-200 flex gap-3">
              {m.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.image_url}
                  alt={m.name}
                  className="w-14 h-14 rounded-lg object-cover border border-stone-200 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-lg bg-stone-100 flex items-center justify-center text-stone-400 shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono font-semibold text-[#1f4230]">{m.code}</span>
                    <h3 className="text-sm font-semibold text-stone-900 truncate">{m.name}</h3>
                  </div>
                  <button
                    onClick={() => openEdit(m)}
                    className="p-1.5 rounded-lg bg-stone-100 text-stone-700 shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  {MATERIAL_CATEGORY_LABELS[m.category]}
                  {m.size_spec ? ` • ${m.size_spec}` : ''}
                  {m.color ? ` • ${m.color}` : ''}
                </p>
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className={isLow ? 'font-semibold text-amber-700' : 'text-stone-700'}>
                    Tồn: {formatNumberVN(m.current_stock)} {m.stock_unit}
                  </span>
                  {isOwner && m.material_costs && (
                    <span className="font-semibold text-[#1f4230]">
                      {formatUnitVnd(m.material_costs.avg_cost, m.stock_unit)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Thêm / Sửa */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="text-base font-bold text-stone-900">
                {form.id ? 'Sửa vật liệu' : 'Thêm vật liệu mới'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Mã vật liệu *
                  </label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="VD: NLD01"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Phân loại *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as MaterialCategory })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                  >
                    {Object.entries(MATERIAL_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Tên vật liệu *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Dây sáp #6 Cà phê (0.5mm, 10m)"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Kích cỡ
                  </label>
                  <input
                    value={form.size_spec}
                    onChange={(e) => setForm({ ...form, size_spec: e.target.value })}
                    placeholder="6mm / 0.5mm"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Màu sắc
                  </label>
                  <input
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Trắng / Xanh"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Đơn vị kho *
                  </label>
                  <input
                    required
                    value={form.stock_unit}
                    onChange={(e) => setForm({ ...form, stock_unit: e.target.value })}
                    placeholder="viên / cm / cái"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Mức tồn tối thiểu
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.min_stock_alert}
                    onChange={(e) => setForm({ ...form, min_stock_alert: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>

                {isOwner && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Giá bình quân (đ / ĐVT)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.avg_cost}
                      onChange={(e) => setForm({ ...form, avg_cost: e.target.value })}
                      placeholder="VD: 2500"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Ảnh vật liệu
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-stone-300 text-xs font-medium cursor-pointer hover:bg-stone-50">
                    <Upload className="w-4 h-4" />
                    <span>{uploading ? 'Đang tải...' : 'Chọn ảnh tải lên'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {form.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.image_url}
                      alt="Preview"
                      className="w-10 h-10 rounded-lg object-cover border border-stone-200"
                    />
                  )}
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu vật liệu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
