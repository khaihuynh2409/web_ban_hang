'use client';

import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet } from 'lucide-react';
import { formatDateVN, formatMarginPercent, formatNumberVN, formatVnd } from '@/lib/format';

interface OrderRow {
  id: string;
  order_code: string;
  channel: string;
  status: string;
  final_amount: number;
  created_at: string;
  order_items?: {
    product_name_snapshot: string;
    size_label_snapshot: string;
    quantity: number;
    line_total: number;
    order_item_costs?: { total_cost_snapshot: number } | null;
  }[];
}

interface ExpenseRow {
  id: string;
  expense_date: string;
  category: string;
  amount: number;
}

interface MaterialRow {
  id: string;
  code: string;
  name: string;
  stock_unit: string;
  current_stock: number;
  updated_at: string;
  material_costs?: { avg_cost: number } | null;
}

export function ReportsClient({
  orders,
  expenses,
  materials,
}: {
  orders: OrderRow[];
  expenses: ExpenseRow[];
  materials: MaterialRow[];
}) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [channel, setChannel] = useState('all');

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === 'returned') return false;
      if (channel !== 'all' && o.channel !== channel) return false;
      const d = o.created_at.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [orders, fromDate, toDate, channel]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (fromDate && e.expense_date < fromDate) return false;
      if (toDate && e.expense_date > toDate) return false;
      return true;
    });
  }, [expenses, fromDate, toDate]);

  const summary = useMemo(() => {
    const revenue = filteredOrders.reduce((s, o) => s + Number(o.final_amount), 0);
    const cogs = filteredOrders.reduce(
      (s, o) =>
        s +
        (o.order_items ?? []).reduce(
          (si, it) => si + Number(it.order_item_costs?.total_cost_snapshot ?? 0),
          0
        ),
      0
    );
    const grossProfit = revenue - cogs;
    const totalExpense = filteredExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const netProfit = grossProfit - totalExpense;
    const margin = revenue > 0 ? grossProfit / revenue : null;
    return { revenue, cogs, grossProfit, totalExpense, netProfit, margin };
  }, [filteredOrders, filteredExpenses]);

  const byChannel = useMemo(() => {
    const map = new Map<string, { orders: number; revenue: number; cogs: number }>();
    for (const o of filteredOrders) {
      const prev = map.get(o.channel) ?? { orders: 0, revenue: 0, cogs: 0 };
      const orderCogs = (o.order_items ?? []).reduce(
        (si, it) => si + Number(it.order_item_costs?.total_cost_snapshot ?? 0),
        0
      );
      prev.orders += 1;
      prev.revenue += Number(o.final_amount);
      prev.cogs += orderCogs;
      map.set(o.channel, prev);
    }
    return [...map.entries()];
  }, [filteredOrders]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of filteredOrders) {
      for (const it of o.order_items ?? []) {
        const key = `${it.product_name_snapshot} (${it.size_label_snapshot})`;
        const prev = map.get(key) ?? { name: key, qty: 0, revenue: 0 };
        prev.qty += Number(it.quantity);
        prev.revenue += Number(it.line_total);
        map.set(key, prev);
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, 10);
  }, [filteredOrders]);

  const inventoryValue = useMemo(() => {
    return materials.reduce(
      (s, m) => s + Number(m.current_stock) * Number(m.material_costs?.avg_cost ?? 0),
      0
    );
  }, [materials]);

  const slowMoving = useMemo(() => {
    return materials.filter((m) => Number(m.current_stock) > 0).slice(0, 10);
  }, [materials]);

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    const wsSummary = XLSX.utils.json_to_sheet([
      {
        'Doanh thu': summary.revenue,
        'Giá vốn': summary.cogs,
        'Lãi gộp': summary.grossProfit,
        'Chi phí': summary.totalExpense,
        'Lãi ròng': summary.netProfit,
        'Giá trị tồn kho': inventoryValue,
      },
    ]);
    const wsChannel = XLSX.utils.json_to_sheet(
      byChannel.map(([ch, v]) => ({
        'Kênh bán': ch,
        'Số đơn': v.orders,
        'Doanh thu': v.revenue,
        'Giá vốn': v.cogs,
        'Lãi gộp': v.revenue - v.cogs,
      }))
    );
    const wsTop = XLSX.utils.json_to_sheet(
      topProducts.map((p) => ({
        'Mẫu / Size': p.name,
        'Số lượng bán': p.qty,
        'Doanh thu': p.revenue,
      }))
    );
    const wsStock = XLSX.utils.json_to_sheet(
      materials.map((m) => ({
        'Mã NL': m.code,
        'Tên': m.name,
        'Tồn hiện tại': m.current_stock,
        'ĐVT': m.stock_unit,
        'Giá bình quân': m.material_costs?.avg_cost ?? 0,
        'Giá trị tồn': Number(m.current_stock) * Number(m.material_costs?.avg_cost ?? 0),
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsSummary, 'TongHop');
    XLSX.utils.book_append_sheet(wb, wsChannel, 'TheoKenh');
    XLSX.utils.book_append_sheet(wb, wsTop, 'BanChay');
    XLSX.utils.book_append_sheet(wb, wsStock, 'TonKho');
    XLSX.writeFile(wb, `bao_cao_loi_lo_${Date.now()}.xlsx`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Báo cáo Lời / Lỗ & Tồn kho</h2>
          <p className="text-sm text-stone-500">
            Tổng hợp doanh thu, giá vốn, lãi gộp, chi phí, lãi ròng và giá trị tồn kho.
          </p>
        </div>
        <button
          onClick={exportExcel}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" /> Xuất Excel
        </button>
      </div>

      {/* Bộ lọc */}
      <div className="bg-white p-4 rounded-xl border border-stone-200 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1">Từ ngày</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Đến ngày</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Kênh bán</label>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
          >
            <option value="all">Tất cả kênh</option>
            <option value="zalo">Zalo</option>
            <option value="facebook">Facebook</option>
            <option value="shopee">Shopee</option>
            <option value="tiktok">TikTok</option>
            <option value="direct">Bán trực tiếp</option>
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-xl border border-stone-200">
          <span className="text-xs text-stone-500">Doanh thu</span>
          <p className="text-lg font-bold text-stone-900 mt-1">{formatVnd(summary.revenue)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200">
          <span className="text-xs text-stone-500">Giá vốn</span>
          <p className="text-lg font-bold text-stone-900 mt-1">{formatVnd(summary.cogs)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200">
          <span className="text-xs text-stone-500">Lãi gộp ({formatMarginPercent(summary.margin)})</span>
          <p className="text-lg font-bold text-emerald-700 mt-1">{formatVnd(summary.grossProfit)}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200">
          <span className="text-xs text-stone-500">Chi phí</span>
          <p className="text-lg font-bold text-red-700 mt-1">{formatVnd(summary.totalExpense)}</p>
        </div>
        <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200">
          <span className="text-xs text-emerald-800">Lãi ròng</span>
          <p
            className={`text-lg font-bold mt-1 ${
              summary.netProfit < 0 ? 'text-red-700' : 'text-[#1f4230]'
            }`}
          >
            {formatVnd(summary.netProfit)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-stone-200">
          <span className="text-xs text-stone-500">Giá trị tồn kho</span>
          <p className="text-lg font-bold text-stone-900 mt-1">{formatVnd(inventoryValue)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h3 className="text-sm font-bold text-stone-900 mb-3">Theo kênh bán</h3>
          <table className="w-full text-xs text-left">
            <thead className="border-b border-stone-200 text-stone-500">
              <tr>
                <th className="py-2">Kênh</th>
                <th className="py-2 text-right">Đơn</th>
                <th className="py-2 text-right">Doanh thu</th>
                <th className="py-2 text-right">Lãi gộp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {byChannel.map(([ch, v]) => (
                <tr key={ch}>
                  <td className="py-2 font-medium uppercase">{ch}</td>
                  <td className="py-2 text-right">{v.orders}</td>
                  <td className="py-2 text-right">{formatVnd(v.revenue)}</td>
                  <td className="py-2 text-right font-semibold text-emerald-700">
                    {formatVnd(v.revenue - v.cogs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h3 className="text-sm font-bold text-stone-900 mb-3">Top mẫu bán chạy</h3>
          <table className="w-full text-xs text-left">
            <thead className="border-b border-stone-200 text-stone-500">
              <tr>
                <th className="py-2">Mẫu / Size</th>
                <th className="py-2 text-right">SL bán</th>
                <th className="py-2 text-right">Doanh thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {topProducts.map((p) => (
                <tr key={p.name}>
                  <td className="py-2">{p.name}</td>
                  <td className="py-2 text-right font-semibold">{p.qty}</td>
                  <td className="py-2 text-right">{formatVnd(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-stone-200 p-4">
        <h3 className="text-sm font-bold text-stone-900 mb-3">Vật liệu tồn lâu / Ít biến động</h3>
        <table className="w-full text-xs text-left">
          <thead className="border-b border-stone-200 text-stone-500">
            <tr>
              <th className="py-2">Mã</th>
              <th className="py-2">Tên vật liệu</th>
              <th className="py-2 text-right">Tồn hiện tại</th>
              <th className="py-2 text-right">Giá trị tồn</th>
              <th className="py-2 text-right">Cập nhật cuối</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {slowMoving.map((m) => (
              <tr key={m.id}>
                <td className="py-2 font-mono">{m.code}</td>
                <td className="py-2">{m.name}</td>
                <td className="py-2 text-right">
                  {formatNumberVN(m.current_stock)} {m.stock_unit}
                </td>
                <td className="py-2 text-right font-semibold">
                  {formatVnd(Number(m.current_stock) * Number(m.material_costs?.avg_cost ?? 0))}
                </td>
                <td className="py-2 text-right">{formatDateVN(m.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
