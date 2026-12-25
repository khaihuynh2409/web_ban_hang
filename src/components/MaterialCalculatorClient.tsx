'use client';

import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { formatUnitVnd, formatVnd } from '@/lib/format';
import { calculateSuggestedPrice, calculateVariantCost } from '@/lib/pricing';

interface MaterialOption {
  id: string;
  code: string;
  name: string;
  stock_unit: string;
  material_costs?: { avg_cost: number } | null;
}

export function MaterialCalculatorClient({
  materials,
  settings,
}: {
  materials: MaterialOption[];
  settings: { default_wastage_rate: number; hourly_labor_rate: number };
}) {
  const [rows, setRows] = useState<{ materialId: string; quantity: string }[]>(() =>
    materials[0] ? [{ materialId: materials[0].id, quantity: '1' }] : []
  );
  const [wastagePct, setWastagePct] = useState(
    String(Number(settings.default_wastage_rate) * 100)
  );
  const [packagingCost, setPackagingCost] = useState('0');
  const [laborMinutes, setLaborMinutes] = useState('20');
  const [targetMarginPct, setTargetMarginPct] = useState('55');

  const computedRows = useMemo(() => {
    return rows.map((r) => {
      const mat = materials.find((m) => m.id === r.materialId);
      const qty = Number(r.quantity || 0);
      const unitCost = Number(mat?.material_costs?.avg_cost ?? 0);
      return {
        ...r,
        mat,
        qty,
        unitCost,
        lineTotal: qty * unitCost,
      };
    });
  }, [rows, materials]);

  const costResult = useMemo(() => {
    return calculateVariantCost({
      materialLines: computedRows.map((r) => ({
        quantity: r.qty,
        avgCost: r.unitCost,
      })),
      wastageRate: Math.min(0.99, Math.max(0, Number(wastagePct || 0) / 100)),
      packagingCost: Number(packagingCost || 0),
      laborMinutes: Number(laborMinutes || 0),
      hourlyLaborRate: Number(settings.hourly_labor_rate),
    });
  }, [computedRows, wastagePct, packagingCost, laborMinutes, settings.hourly_labor_rate]);

  const suggestedPrice = calculateSuggestedPrice(
    costResult.totalCost,
    Math.min(0.99, Math.max(0, Number(targetMarginPct || 0) / 100))
  );

  function exportExcel() {
    const data = computedRows.map((r, idx) => ({
      STT: idx + 1,
      'Mã NL': r.mat?.code ?? '',
      'Tên nguyên liệu': r.mat?.name ?? '',
      ĐVT: r.mat?.stock_unit ?? '',
      'Đơn giá / ĐVT': r.unitCost,
      'Số lượng dùng': r.qty,
      'Thành tiền': r.lineTotal,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TinhNhanhNL');
    XLSX.writeFile(wb, `bang_tinh_nguyen_lieu_${Date.now()}.xlsx`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Bảng tính nguyên liệu</h2>
          <p className="text-sm text-stone-500">
            Tra cứu nhanh giá từng nguyên liệu, cộng thành tiền và ước tính giá vốn mẫu vòng mới.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setRows(materials[0] ? [{ materialId: materials[0].id, quantity: '1' }] : [])
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold hover:bg-stone-50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Làm mới
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1f4230] text-white text-xs font-semibold hover:bg-[#173324] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" /> Xuất Excel
          </button>
        </div>
      </div>

      {/* Bảng chọn nguyên liệu */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
          <span className="text-sm font-bold text-stone-900">Danh sách nguyên liệu tính thử</span>
          <button
            type="button"
            onClick={() =>
              materials[0] &&
              setRows((prev) => [...prev, { materialId: materials[0].id, quantity: '1' }])
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f4230] hover:underline cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Thêm dòng
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="px-3 py-2.5 w-10">STT</th>
                <th className="px-3 py-2.5">Mã & Tên nguyên liệu</th>
                <th className="px-3 py-2.5">ĐVT</th>
                <th className="px-3 py-2.5 text-right">Đơn giá / ĐVT</th>
                <th className="px-3 py-2.5 w-32">SL dùng</th>
                <th className="px-3 py-2.5 text-right">Thành tiền</th>
                <th className="px-3 py-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {computedRows.map((r, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 text-stone-500">{idx + 1}</td>
                  <td className="px-3 py-2">
                    <select
                      value={r.materialId}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, materialId: e.target.value } : x
                          )
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs"
                    >
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} - {m.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">{r.mat?.stock_unit ?? '—'}</td>
                  <td className="px-3 py-2 text-right font-medium text-[#1f4230]">
                    {formatUnitVnd(r.unitCost, r.mat?.stock_unit)}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={r.quantity}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-stone-900">
                    {formatVnd(r.lineTotal)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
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

      {/* Ước tính giá vốn & giá đề xuất */}
      <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
        <h3 className="text-sm font-bold text-stone-900">Ước tính giá vốn & Giá bán gợi ý</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Hao hụt (%)</label>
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
            <label className="block text-xs font-semibold text-stone-700 mb-1">Bao bì (đ)</label>
            <input
              type="number"
              min="0"
              value={packagingCost}
              onChange={(e) => setPackagingCost(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Số phút làm ({formatVnd(settings.hourly_labor_rate)}/giờ)
            </label>
            <input
              type="number"
              min="0"
              value={laborMinutes}
              onChange={(e) => setLaborMinutes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Biên lãi mong muốn (%)
            </label>
            <input
              type="number"
              min="0"
              max="99"
              value={targetMarginPct}
              onChange={(e) => setTargetMarginPct(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2">
          <div className="p-3 rounded-lg bg-stone-50">
            <span className="text-xs text-stone-500 block">Tiền nguyên liệu</span>
            <span className="text-base font-bold text-stone-900">
              {formatVnd(costResult.materialsCost)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-stone-50">
            <span className="text-xs text-stone-500 block">Hao hụt ({wastagePct}%)</span>
            <span className="text-base font-bold text-stone-900">
              {formatVnd(costResult.wastageCost)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-stone-50">
            <span className="text-xs text-stone-500 block">Bao bì + Công</span>
            <span className="text-base font-bold text-stone-900">
              {formatVnd(costResult.packagingCost + costResult.laborCost)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50">
            <span className="text-xs text-emerald-800 block">Tổng giá vốn</span>
            <span className="text-base font-bold text-[#1f4230]">
              {formatVnd(costResult.totalCost)}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#1f4230] text-white">
            <span className="text-xs text-emerald-200 block">Giá bán đề xuất</span>
            <span className="text-base font-bold">{formatVnd(suggestedPrice)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
