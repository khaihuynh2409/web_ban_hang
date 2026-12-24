'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Plus, Printer, Save, ShoppingBag, Trash2 } from 'lucide-react';
import { formatMarginPercent, formatNumberVN, formatVnd } from '@/lib/format';
import { calculateBatchSummary, calculateVariantCost } from '@/lib/pricing';

interface RecipeMat {
  id: string;
  code: string;
  name: string;
  stock_unit: string;
  current_stock: number;
  material_costs?: { avg_cost: number } | null;
}

interface VariantOption {
  id: string;
  sku: string;
  size_label: string;
  selling_price: number;
  product_variant_costs?: {
    labor_minutes: number;
    wastage_rate_override: number | null;
  } | null;
  variant_recipe_items?: {
    material_id: string;
    quantity: number;
    item_role: 'material' | 'packaging';
    materials?: RecipeMat | null;
  }[];
}

interface ProductOption {
  id: string;
  code: string;
  name: string;
  product_variants?: VariantOption[];
}

export function CalculatorClient({
  isOwner,
  products,
  settings,
}: {
  isOwner: boolean;
  products: ProductOption[];
  settings: { default_wastage_rate: number; hourly_labor_rate: number };
}) {
  const router = useRouter();
  const flatVariants = useMemo(() => {
    const list: {
      variant: VariantOption;
      productName: string;
      productCode: string;
      unitCost: number;
    }[] = [];

    for (const p of products) {
      for (const v of p.product_variants ?? []) {
        let unitCost = 0;
        if (isOwner) {
          const items = v.variant_recipe_items ?? [];
          const matLines = items
            .filter((r) => r.item_role === 'material')
            .map((r) => ({
              quantity: Number(r.quantity),
              avgCost: Number(r.materials?.material_costs?.avg_cost ?? 0),
            }));
          const pkgCost = items
            .filter((r) => r.item_role === 'packaging')
            .reduce(
              (s, r) => s + Number(r.quantity) * Number(r.materials?.material_costs?.avg_cost ?? 0),
              0
            );
          const wastageRate =
            v.product_variant_costs?.wastage_rate_override !== null &&
            v.product_variant_costs?.wastage_rate_override !== undefined
              ? Number(v.product_variant_costs.wastage_rate_override)
              : Number(settings.default_wastage_rate);
          unitCost = calculateVariantCost({
            materialLines: matLines,
            wastageRate,
            packagingCost: pkgCost,
            laborMinutes: Number(v.product_variant_costs?.labor_minutes ?? 0),
            hourlyLaborRate: Number(settings.hourly_labor_rate),
          }).totalCost;
        }
        list.push({ variant: v, productName: p.name, productCode: p.code, unitCost });
      }
    }
    return list;
  }, [products, isOwner, settings]);

  const [quoteTitle, setQuoteTitle] = useState('Bảng tính đơn hàng mới');
  const [customerName, setCustomerName] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [discountFixed, setDiscountFixed] = useState('0');
  const [rows, setRows] = useState<
    { variantId: string; quantity: string; unitPrice: string }[]
  >(() =>
    flatVariants[0]
      ? [
          {
            variantId: flatVariants[0].variant.id,
            quantity: '1',
            unitPrice: String(flatVariants[0].variant.selling_price),
          },
        ]
      : []
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const items = rows.map((r) => {
      const found = flatVariants.find((fv) => fv.variant.id === r.variantId);
      return {
        quantity: Number(r.quantity || 0),
        unitCost: found?.unitCost ?? 0,
        unitSellingPrice: Number(r.unitPrice || 0),
      };
    });
    return calculateBatchSummary(
      items,
      Number(discountPercent || 0) / 100,
      Number(discountFixed || 0)
    );
  }, [rows, flatVariants, discountPercent, discountFixed]);

  // Tổng hợp vật liệu cần dùng, đang có, còn thiếu
  const materialRequirements = useMemo(() => {
    const map = new Map<
      string,
      { code: string; name: string; unit: string; needed: number; current: number }
    >();

    for (const r of rows) {
      const qty = Number(r.quantity || 0);
      if (qty <= 0) continue;
      const found = flatVariants.find((fv) => fv.variant.id === r.variantId);
      for (const rec of found?.variant.variant_recipe_items ?? []) {
        const m = rec.materials;
        if (!m) continue;
        const prev = map.get(m.id);
        const addQty = Number(rec.quantity) * qty;
        if (prev) {
          prev.needed += addQty;
        } else {
          map.set(m.id, {
            code: m.code,
            name: m.name,
            unit: m.stock_unit,
            needed: addQty,
            current: Number(m.current_stock),
          });
        }
      }
    }

    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [rows, flatVariants]);

  function exportExcel() {
    const data = rows.map((r) => {
      const found = flatVariants.find((fv) => fv.variant.id === r.variantId);
      const qty = Number(r.quantity || 0);
      const unitPrice = Number(r.unitPrice || 0);
      return {
        SKU: found?.variant.sku ?? '',
        'Sản phẩm': found?.productName ?? '',
        Size: found?.variant.size_label ?? '',
        'Số lượng': qty,
        'Đơn giá bán': unitPrice,
        'Thành tiền': qty * unitPrice,
        ...(isOwner ? { 'Giá vốn / cái': found?.unitCost ?? 0 } : {}),
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BaoGia');
    XLSX.writeFile(wb, `bang_tinh_${Date.now()}.xlsx`);
  }

  async function saveQuote() {
    setError(null);
    setMessage(null);
    const items = rows.map((r) => {
      const found = flatVariants.find((fv) => fv.variant.id === r.variantId);
      return {
        variant_id: r.variantId,
        product_name_snapshot: found?.productName ?? '',
        size_label_snapshot: found?.variant.size_label ?? '',
        quantity: Number(r.quantity || 0),
        unit_selling_price: Number(r.unitPrice || 0),
      };
    });

    const res = await fetch('/api/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: quoteTitle,
        customer_name: customerName,
        discount_percent: Number(discountPercent || 0) / 100,
        discount_fixed: Number(discountFixed || 0),
        gross_selling_total: summary.grossSellingTotal,
        net_selling_total: summary.netSellingTotal,
        total_cost: isOwner ? summary.totalCost : undefined,
        gross_profit: isOwner ? summary.grossProfit : undefined,
        margin_ratio: isOwner ? summary.marginRatio : undefined,
        items,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Không thể lưu báo giá.');
      return;
    }
    setMessage(`Đã lưu báo giá ${json.quote.quote_code}!`);
  }

  async function convertToOrder() {
    setError(null);
    const items = rows.map((r) => {
      const found = flatVariants.find((fv) => fv.variant.id === r.variantId);
      return {
        variant_id: r.variantId,
        product_name_snapshot: found?.productName ?? '',
        size_label_snapshot: found?.variant.size_label ?? '',
        quantity: Number(r.quantity || 0),
        unit_selling_price: Number(r.unitPrice || 0),
      };
    });

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name_snapshot: customerName || 'Khách lẻ',
        channel: 'zalo',
        discount_amount: summary.discountAmount,
        items,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Không thể chuyển thành đơn hàng.');
      return;
    }
    router.push('/don-hang');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Bảng tính sản phẩm đã chọn</h2>
          <p className="text-sm text-stone-500">
            Tính nhanh giá bán, giảm giá, tồn kho vật liệu thiếu/đủ, xuất Excel/PDF hoặc chuyển thành đơn hàng.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold hover:bg-stone-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" /> Xuất Excel
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold hover:bg-stone-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> In / Xuất PDF
          </button>
          <button
            onClick={saveQuote}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1f4230] text-[#1f4230] bg-white text-xs font-semibold hover:bg-emerald-50 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Lưu báo giá
          </button>
          <button
            onClick={convertToOrder}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1f4230] text-white text-xs font-semibold hover:bg-[#173324] cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" /> Chuyển thành đơn
          </button>
        </div>
      </div>

      {/* Thông tin báo giá */}
      <div className="bg-white p-4 rounded-xl border border-stone-200 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1">Tiêu đề báo giá</label>
          <input
            value={quoteTitle}
            onChange={(e) => setQuoteTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Tên khách hàng</label>
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Khách lẻ / Tên Zalo"
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Giảm giá (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            value={discountPercent}
            onChange={(e) => setDiscountPercent(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Giảm thêm (đ)</label>
          <input
            type="number"
            min="0"
            value={discountFixed}
            onChange={(e) => setDiscountFixed(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
          />
        </div>
      </div>

      {/* Danh sách sản phẩm đã chọn */}
      <div className="bg-white p-4 rounded-xl border border-stone-200 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-stone-900">Sản phẩm đã chọn</h3>
          <button
            type="button"
            onClick={() =>
              flatVariants[0] &&
              setRows((prev) => [
                ...prev,
                {
                  variantId: flatVariants[0].variant.id,
                  quantity: '1',
                  unitPrice: String(flatVariants[0].variant.selling_price),
                },
              ])
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f4230] hover:underline print:hidden cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm mẫu
          </button>
        </div>

        {rows.map((r, idx) => {
          const found = flatVariants.find((fv) => fv.variant.id === r.variantId);
          return (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center border-b border-stone-100 pb-2">
              <select
                value={r.variantId}
                onChange={(e) => {
                  const next = flatVariants.find((fv) => fv.variant.id === e.target.value);
                  setRows((prev) =>
                    prev.map((x, i) =>
                      i === idx
                        ? {
                            ...x,
                            variantId: e.target.value,
                            unitPrice: String(next?.variant.selling_price ?? 0),
                          }
                        : x
                    )
                  );
                }}
                className="md:col-span-6 px-3 py-2 rounded-lg border border-stone-300 text-xs bg-white"
              >
                {flatVariants.map((fv) => (
                  <option key={fv.variant.id} value={fv.variant.id}>
                    {fv.productCode} - {fv.productName} • Size {fv.variant.size_label} ({fv.variant.sku})
                  </option>
                ))}
              </select>
              <div className="md:col-span-2">
                <input
                  type="number"
                  min="1"
                  value={r.quantity}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                    )
                  }
                  placeholder="SL"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <input
                  type="number"
                  min="0"
                  value={r.unitPrice}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x))
                    )
                  }
                  placeholder="Đơn giá bán"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-semibold"
                />
                {isOwner && found && (
                  <span className="text-[10px] text-stone-500">Vốn: {formatVnd(found.unitCost)}/cái</span>
                )}
              </div>
              <div className="md:col-span-1 flex justify-end print:hidden">
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        {/* Tổng kết tài chính */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-3">
          {isOwner && (
            <div className="p-3 rounded-lg bg-stone-50">
              <span className="text-xs text-stone-500 block">Tổng giá vốn</span>
              <span className="text-base font-bold text-stone-900">{formatVnd(summary.totalCost)}</span>
            </div>
          )}
          <div className="p-3 rounded-lg bg-stone-50">
            <span className="text-xs text-stone-500 block">Tổng giá bán</span>
            <span className="text-base font-bold text-stone-900">{formatVnd(summary.grossSellingTotal)}</span>
          </div>
          <div className="p-3 rounded-lg bg-stone-50">
            <span className="text-xs text-stone-500 block">Giảm giá</span>
            <span className="text-base font-bold text-amber-700">{formatVnd(summary.discountAmount)}</span>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50">
            <span className="text-xs text-emerald-800 block">Thực thu</span>
            <span className="text-base font-bold text-[#1f4230]">{formatVnd(summary.netSellingTotal)}</span>
          </div>
          {isOwner && (
            <>
              <div className="p-3 rounded-lg bg-emerald-50">
                <span className="text-xs text-emerald-800 block">Lời / Lỗ</span>
                <span
                  className={`text-base font-bold ${
                    summary.grossProfit < 0 ? 'text-red-600' : 'text-[#1f4230]'
                  }`}
                >
                  {formatVnd(summary.grossProfit)}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50">
                <span className="text-xs text-emerald-800 block">Biên lãi</span>
                <span className="text-base font-bold text-[#1f4230]">
                  {formatMarginPercent(summary.marginRatio)}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-red-700 bg-red-50 p-3 rounded-lg">{error}</p>}
      {message && <p className="text-xs text-[#1f4230] bg-emerald-50 p-3 rounded-lg">{message}</p>}

      {/* Vật liệu cần dùng / đang có / còn thiếu */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-stone-200 font-bold text-sm text-stone-900">
          Kiểm tra vật liệu cho lô sản phẩm đã chọn
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-stone-50 text-stone-600 border-b border-stone-200">
            <tr>
              <th className="px-4 py-2.5">Mã NL</th>
              <th className="px-4 py-2.5">Tên vật liệu</th>
              <th className="px-4 py-2.5 text-right">Cần dùng</th>
              <th className="px-4 py-2.5 text-right">Đang có</th>
              <th className="px-4 py-2.5 text-right">Còn thiếu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {materialRequirements.map((m) => {
              const shortage = Math.max(0, m.needed - m.current);
              return (
                <tr key={m.code} className={shortage > 0 ? 'bg-red-50/70' : ''}>
                  <td className="px-4 py-2 font-mono font-semibold">{m.code}</td>
                  <td className="px-4 py-2">{m.name}</td>
                  <td className="px-4 py-2 text-right font-semibold">
                    {formatNumberVN(m.needed)} {m.unit}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {formatNumberVN(m.current)} {m.unit}
                  </td>
                  <td
                    className={`px-4 py-2 text-right font-bold ${
                      shortage > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {shortage > 0 ? `${formatNumberVN(shortage)} ${m.unit}` : 'Đủ'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
