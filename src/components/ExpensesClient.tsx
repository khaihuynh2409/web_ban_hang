'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatDateVN, formatVnd } from '@/lib/format';

interface ExpenseRow {
  id: string;
  expense_date: string;
  category: string;
  amount: number;
  description: string;
}

const EXPENSE_LABELS: Record<string, string> = {
  ads: 'Quảng cáo',
  platform_fee: 'Phí sàn',
  shop_shipping: 'Ship shop chịu',
  rent: 'Mặt bằng',
  tools: 'Dụng cụ',
  other: 'Khác',
};

export function ExpensesClient({ initialExpenses }: { initialExpenses: ExpenseRow[] }) {
  const [expenses, setExpenses] = useState<ExpenseRow[]>(initialExpenses);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState('ads');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expense_date: date,
          category,
          amount: Number(amount),
          description,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setExpenses((prev) => [json.expense, ...prev]);
        setAmount('');
        setDescription('');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Xóa khoản chi phí này?')) return;
    const res = await fetch(`/api/expenses?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setExpenses((prev) => prev.filter((x) => x.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Chi phí vận hành</h2>
          <p className="text-sm text-stone-500">
            Quảng cáo, phí sàn, ship shop chịu, mặt bằng, dụng cụ (chỉ Chủ shop xem).
          </p>
        </div>
        <div className="text-right">
          <span className="text-xs text-stone-500 block">Tổng chi phí đang hiển thị</span>
          <span className="text-lg font-bold text-red-700">{formatVnd(total)}</span>
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-white p-4 rounded-xl border border-stone-200 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold mb-1">Ngày chi</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Loại chi phí</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
          >
            {Object.entries(EXPENSE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Số tiền (đ) *</label>
          <input
            type="number"
            min="0"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Mô tả *</label>
          <input
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="VD: Chạy ads TikTok"
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Ghi chi phí
        </button>
      </form>

      <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
            <tr>
              <th className="px-4 py-2.5">Ngày</th>
              <th className="px-4 py-2.5">Loại</th>
              <th className="px-4 py-2.5">Mô tả</th>
              <th className="px-4 py-2.5 text-right">Số tiền</th>
              <th className="px-4 py-2.5 text-right">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {expenses.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2.5">{formatDateVN(e.expense_date)}</td>
                <td className="px-4 py-2.5">{EXPENSE_LABELS[e.category] ?? e.category}</td>
                <td className="px-4 py-2.5">{e.description}</td>
                <td className="px-4 py-2.5 text-right font-semibold text-red-700">
                  {formatVnd(e.amount)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    onClick={() => handleDelete(e.id)}
                    className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
