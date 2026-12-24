'use client';

import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  PackagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatDateTimeVN, formatDateVN, formatNumberVN, formatUnitVnd, formatVnd } from '@/lib/format';
import { allocatePurchaseCosts } from '@/lib/inventory';

interface MaterialOption {
  id: string;
  code: string;
  name: string;
  stock_unit: string;
  current_stock: number;
  material_costs?: { avg_cost: number } | null;
}

interface PurchaseOrderRow {
  id: string;
  po_code: string;
  import_date: string;
  supplier_name_snapshot: string | null;
  notes: string | null;
  purchase_order_costs?: {
    subtotal_amount: number;
    shipping_fee: number;
    discount_amount: number;
    total_amount: number;
  } | null;
  purchase_order_items?: {
    id: string;
    purchase_unit: string;
    conversion_factor: number;
    purchase_qty: number;
    stock_qty: number;
    materials?: { code: string; name: string; stock_unit: string } | null;
  }[];
}

interface MovementRow {
  id: string;
  movement_type: string;
  quantity_delta: number;
  balance_after: number;
  reason: string | null;
  created_at: string;
  materials?: { code: string; name: string; stock_unit: string } | null;
}

interface ExcelPreviewRow {
  rowNum: number;
  code: string;
  name: string;
  category: string;
  stock_unit: string;
  opening_stock: number;
  min_stock_alert: number;
  avg_cost: number;
  error: string | null;
}

const MOVEMENT_LABELS: Record<string, string> = {
  import: 'Nhập hàng',
  order_deduct: 'Trừ kho đơn',
  order_return: 'Hoàn kho đơn',
  wastage: 'Hao hụt',
  adjustment: 'Điều chỉnh',
  stocktake: 'Kiểm kê',
  opening_stock: 'Tồn đầu kỳ',
};

export function InventoryClient({
  isOwner,
  materials,
  suppliers,
  initialPurchaseOrders,
  initialMovements,
}: {
  isOwner: boolean;
  materials: MaterialOption[];
  suppliers: { id: string; name: string }[];
  initialPurchaseOrders: PurchaseOrderRow[];
  initialMovements: MovementRow[];
}) {
  const [tab, setTab] = useState<'import' | 'ledger' | 'excel'>('import');
  const [purchaseOrders, setPurchaseOrders] = useState(initialPurchaseOrders);
  const [movements, setMovements] = useState(initialMovements);

  // Form phiếu nhập
  const [importDate, setImportDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [supplierId, setSupplierId] = useState('');
  const [notes, setNotes] = useState('');
  const [shippingFee, setShippingFee] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [lines, setLines] = useState([
    {
      material_id: materials[0]?.id ?? '',
      purchase_unit: materials[0]?.stock_unit ?? 'viên',
      conversion_factor: '1',
      purchase_qty: '1',
      unit_price_purchase: '0',
    },
  ]);
  const [poSubmitting, setPoSubmitting] = useState(false);
  const [poMsg, setPoMsg] = useState<string | null>(null);
  const [poErr, setPoErr] = useState<string | null>(null);

  // Form điều chỉnh / hao hụt / kiểm kê
  const [adjMatId, setAdjMatId] = useState(materials[0]?.id ?? '');
  const [adjType, setAdjType] = useState<'wastage' | 'adjustment' | 'stocktake'>('wastage');
  const [adjDelta, setAdjDelta] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjMsg, setAdjMsg] = useState<string | null>(null);
  const [adjErr, setAdjErr] = useState<string | null>(null);

  // Excel import preview
  const [excelRows, setExcelRows] = useState<ExcelPreviewRow[]>([]);
  const [excelResult, setExcelResult] = useState<string | null>(null);
  const [excelImporting, setExcelImporting] = useState(false);

  const allocatedPreview = useMemo(() => {
    if (!isOwner) return [];
    return allocatePurchaseCosts(
      lines.map((l) => ({
        materialId: l.material_id,
        purchaseQty: Number(l.purchase_qty || 0),
        conversionFactor: Number(l.conversion_factor || 1),
        unitPricePurchase: Number(l.unit_price_purchase || 0),
      })),
      Number(shippingFee || 0),
      Number(discountAmount || 0)
    );
  }, [isOwner, lines, shippingFee, discountAmount]);

  function addLine() {
    const first = materials[0];
    setLines((prev) => [
      ...prev,
      {
        material_id: first?.id ?? '',
        purchase_unit: first?.stock_unit ?? 'viên',
        conversion_factor: '1',
        purchase_qty: '1',
        unit_price_purchase: '0',
      },
    ]);
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleCreatePO(e: React.FormEvent) {
    e.preventDefault();
    setPoSubmitting(true);
    setPoErr(null);
    setPoMsg(null);
    try {
      const res = await fetch('/api/purchase-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          import_date: importDate,
          supplier_id: supplierId || null,
          notes,
          shipping_fee: isOwner ? Number(shippingFee || 0) : 0,
          discount_amount: isOwner ? Number(discountAmount || 0) : 0,
          items: lines.map((l) => ({
            material_id: l.material_id,
            purchase_unit: l.purchase_unit,
            conversion_factor: Number(l.conversion_factor || 1),
            purchase_qty: Number(l.purchase_qty || 0),
            unit_price_purchase: isOwner ? Number(l.unit_price_purchase || 0) : 0,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPoErr(json.error || 'Lỗi tạo phiếu nhập.');
        return;
      }
      setPoMsg(`Đã lưu phiếu nhập ${json.result.po_code} và cập nhật tồn kho!`);
      const listRes = await fetch('/api/purchase-orders');
      if (listRes.ok) {
        const listJson = await listRes.json();
        setPurchaseOrders(listJson.purchaseOrders ?? []);
      }
    } finally {
      setPoSubmitting(false);
    }
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    setAdjErr(null);
    setAdjMsg(null);

    const deltaNum = Number(adjDelta);
    const signedDelta = adjType === 'wastage' ? -Math.abs(deltaNum) : deltaNum;

    const res = await fetch('/api/stock/adjust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        material_id: adjMatId,
        movement_type: adjType,
        quantity_delta: signedDelta,
        reason: adjReason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setAdjErr(json.error || 'Không thể điều chỉnh tồn kho.');
      return;
    }
    setAdjMsg(`Đã cập nhật tồn kho mới: ${formatNumberVN(json.result.balance_after)}`);
    setAdjDelta('');
    setAdjReason('');
    setMovements((prev) => [
      {
        id: String(Date.now()),
        movement_type: adjType,
        quantity_delta: signedDelta,
        balance_after: json.result.balance_after,
        reason: adjReason,
        created_at: new Date().toISOString(),
        materials: materials.find((m) => m.id === adjMatId),
      },
      ...prev,
    ]);
  }

  function downloadExcelTemplate() {
    const ws = XLSX.utils.json_to_sheet([
      {
        'Mã NL': 'NL001',
        'Tên nguyên liệu': 'Hạt đá thạch anh hồng 8mm',
        'Phân loại': 'da',
        'ĐVT': 'viên',
        'Tồn đầu kỳ': 100,
        'Tồn tối thiểu': 20,
        ...(isOwner ? { 'Giá bình quân': 2500 } : {}),
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'VatLieu');
    XLSX.writeFile(wb, 'mau_nhap_vat_lieu.xlsx');
  }

  async function handleExcelFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelResult(null);

    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);

    const parsed: ExcelPreviewRow[] = raw.map((r, idx) => {
      const code = String(r['Mã NL'] ?? r['code'] ?? '').trim().toUpperCase();
      const name = String(r['Tên nguyên liệu'] ?? r['name'] ?? '').trim();
      const category = String(r['Phân loại'] ?? r['category'] ?? 'khac').trim().toLowerCase();
      const stock_unit = String(r['ĐVT'] ?? r['stock_unit'] ?? '').trim();
      const opening_stock = Number(r['Tồn đầu kỳ'] ?? r['opening_stock'] ?? 0);
      const min_stock_alert = Number(r['Tồn tối thiểu'] ?? r['min_stock_alert'] ?? 0);
      const avg_cost = Number(r['Giá bình quân'] ?? r['avg_cost'] ?? 0);

      let error: string | null = null;
      if (!code) error = 'Thiếu Mã NL';
      else if (!name) error = 'Thiếu Tên nguyên liệu';
      else if (!stock_unit) error = 'Thiếu ĐVT';
      else if (Number.isNaN(opening_stock) || opening_stock < 0) error = 'Tồn đầu kỳ không hợp lệ';

      return {
        rowNum: idx + 2,
        code,
        name,
        category,
        stock_unit,
        opening_stock,
        min_stock_alert,
        avg_cost,
        error,
      };
    });

    setExcelRows(parsed);
  }

  async function handleConfirmExcelImport() {
    const validRows = excelRows.filter((r) => !r.error);
    if (validRows.length === 0) return;

    setExcelImporting(true);
    try {
      const res = await fetch('/api/materials/import-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: validRows }),
      });
      const json = await res.json();
      if (!res.ok) {
        setExcelResult(json.error || 'Lỗi nhập Excel.');
        return;
      }
      setExcelResult(`Đã nhập thành công ${json.importedCount} vật liệu!`);
    } finally {
      setExcelImporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Nhập hàng & Quản lý Kho</h2>
        <p className="text-sm text-stone-500">
          Tồn kho được tính hoàn toàn từ sổ xuất nhập bất biến, chống tồn âm.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-2">
        <button
          onClick={() => setTab('import')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            tab === 'import' ? 'bg-[#1f4230] text-white' : 'bg-white text-stone-700 border border-stone-200'
          }`}
        >
          <PackagePlus className="w-4 h-4" />
          <span>Phiếu nhập hàng</span>
        </button>
        <button
          onClick={() => setTab('ledger')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            tab === 'ledger' ? 'bg-[#1f4230] text-white' : 'bg-white text-stone-700 border border-stone-200'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Sổ kho & Điều chỉnh</span>
        </button>
        <button
          onClick={() => setTab('excel')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
            tab === 'excel' ? 'bg-[#1f4230] text-white' : 'bg-white text-stone-700 border border-stone-200'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Nhập Excel đầu kỳ</span>
        </button>
      </div>

      {/* TAB 1: PHIẾU NHẬP */}
      {tab === 'import' && (
        <div className="space-y-6">
          <form onSubmit={handleCreatePO} className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
            <h3 className="text-base font-bold text-stone-900">Tạo phiếu nhập mới</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Ngày nhập</label>
                <input
                  type="date"
                  value={importDate}
                  onChange={(e) => setImportDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Nhà cung cấp</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  <option value="">-- Chọn nhà cung cấp --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Ghi chú</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mã vận đơn / ghi chú..."
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
            </div>

            {/* Các dòng vật liệu */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-700 uppercase">Chi tiết vật liệu nhập</span>
                <button
                  type="button"
                  onClick={addLine}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f4230] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm dòng
                </button>
              </div>

              {lines.map((line, idx) => {
                const mat = materials.find((m) => m.id === line.material_id);
                const stockQty = Number(line.purchase_qty || 0) * Number(line.conversion_factor || 1);
                const alloc = allocatedPreview[idx];
                return (
                  <div key={idx} className="p-3 rounded-lg bg-stone-50 border border-stone-200 grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-medium text-stone-600 mb-1">Vật liệu</label>
                      <select
                        value={line.material_id}
                        onChange={(e) => {
                          const selected = materials.find((m) => m.id === e.target.value);
                          setLines((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    material_id: e.target.value,
                                    purchase_unit: selected?.stock_unit ?? 'viên',
                                  }
                                : x
                            )
                          );
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                      >
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.code} - {m.name} ({m.stock_unit})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-stone-600 mb-1">ĐVT mua</label>
                      <input
                        value={line.purchase_unit}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, purchase_unit: e.target.value } : x))
                          )
                        }
                        placeholder="xâu / gói"
                        className="w-full px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="block text-[11px] font-medium text-stone-600 mb-1">Quy đổi</label>
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        value={line.conversion_factor}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, conversion_factor: e.target.value } : x))
                          )
                        }
                        title="1 ĐVT mua = ? ĐVT kho"
                        className="w-full px-2 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-stone-600 mb-1">
                        SL mua ({formatNumberVN(stockQty)} {mat?.stock_unit})
                      </label>
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        value={line.purchase_qty}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, purchase_qty: e.target.value } : x))
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                      />
                    </div>
                    {isOwner && (
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-medium text-stone-600 mb-1">
                          Đơn giá / {line.purchase_unit}
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={line.unit_price_purchase}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, unit_price_purchase: e.target.value } : x
                              )
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                        />
                        {alloc && (
                          <span className="text-[10px] text-[#1f4230]">
                            Sau phí: {formatUnitVnd(alloc.effectiveUnitCostStock, mat?.stock_unit)}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="md:col-span-1 flex justify-end">
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {isOwner && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-stone-200">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Phí ship (chia theo tỷ lệ giá trị)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={shippingFee}
                    onChange={(e) => setShippingFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Chiết khấu (chia theo tỷ lệ giá trị)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>
            )}

            {poErr && <p className="text-xs text-red-700 bg-red-50 p-2.5 rounded-lg">{poErr}</p>}
            {poMsg && <p className="text-xs text-[#1f4230] bg-emerald-50 p-2.5 rounded-lg">{poMsg}</p>}

            <button
              type="submit"
              disabled={poSubmitting}
              className="px-5 py-2.5 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
            >
              {poSubmitting ? 'Đang lưu phiếu nhập...' : 'Xác nhận nhập kho'}
            </button>
          </form>

          {/* Lịch sử phiếu nhập */}
          <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
            <div className="px-4 py-3 border-b border-stone-200 font-bold text-sm text-stone-900">
              Phiếu nhập gần đây
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 text-stone-600 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-2.5">Mã phiếu</th>
                  <th className="px-4 py-2.5">Ngày</th>
                  <th className="px-4 py-2.5">Nhà cung cấp</th>
                  <th className="px-4 py-2.5">Chi tiết nhập</th>
                  {isOwner && <th className="px-4 py-2.5 text-right">Tổng tiền</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {purchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{po.po_code}</td>
                    <td className="px-4 py-2.5">{formatDateVN(po.import_date)}</td>
                    <td className="px-4 py-2.5">{po.supplier_name_snapshot || '—'}</td>
                    <td className="px-4 py-2.5">
                      {(po.purchase_order_items ?? [])
                        .map(
                          (it) =>
                            `${it.materials?.code}: +${formatNumberVN(it.stock_qty)} ${it.materials?.stock_unit}`
                        )
                        .join(', ')}
                    </td>
                    {isOwner && (
                      <td className="px-4 py-2.5 text-right font-semibold text-[#1f4230]">
                        {po.purchase_order_costs ? formatVnd(po.purchase_order_costs.total_amount) : '—'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SỔ KHO & ĐIỀU CHỈNH */}
      {tab === 'ledger' && (
        <div className="space-y-6">
          <form onSubmit={handleAdjustStock} className="bg-white p-5 rounded-xl border border-stone-200 space-y-3">
            <h3 className="text-base font-bold text-stone-900">Ghi hao hụt / Điều chỉnh / Kiểm kê</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Vật liệu</label>
                <select
                  value={adjMatId}
                  onChange={(e) => setAdjMatId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} - {m.name} (còn {formatNumberVN(m.current_stock)} {m.stock_unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Loại phiếu</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as 'wastage' | 'adjustment' | 'stocktake')}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  <option value="wastage">Ghi hao hụt (trừ kho)</option>
                  <option value="adjustment">Điều chỉnh (+/-)</option>
                  <option value="stocktake">Kiểm kê (+/-)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Số lượng {adjType === 'wastage' ? '(số lượng mất)' : '(âm nếu giảm)'}
                </label>
                <input
                  type="number"
                  required
                  step="any"
                  value={adjDelta}
                  onChange={(e) => setAdjDelta(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Lý do bắt buộc *</label>
                <input
                  required
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="VD: Vỡ hạt khi gia công"
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>
            </div>
            {adjErr && <p className="text-xs text-red-700 bg-red-50 p-2 rounded-lg">{adjErr}</p>}
            {adjMsg && <p className="text-xs text-[#1f4230] bg-emerald-50 p-2 rounded-lg">{adjMsg}</p>}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
            >
              Ghi nhận sổ kho
            </button>
          </form>

          <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 text-stone-600 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-4 py-2.5">Vật liệu</th>
                  <th className="px-4 py-2.5">Loại</th>
                  <th className="px-4 py-2.5 text-right">Thay đổi</th>
                  <th className="px-4 py-2.5 text-right">Tồn sau GD</th>
                  <th className="px-4 py-2.5">Lý do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {movements.map((mv) => (
                  <tr key={mv.id}>
                    <td className="px-4 py-2.5">{formatDateTimeVN(mv.created_at)}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {mv.materials?.code} - {mv.materials?.name}
                    </td>
                    <td className="px-4 py-2.5">{MOVEMENT_LABELS[mv.movement_type] || mv.movement_type}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-semibold ${
                        Number(mv.quantity_delta) >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {Number(mv.quantity_delta) > 0 ? '+' : ''}
                      {formatNumberVN(mv.quantity_delta)} {mv.materials?.stock_unit}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatNumberVN(mv.balance_after)} {mv.materials?.stock_unit}
                    </td>
                    <td className="px-4 py-2.5 text-stone-600">{mv.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: NHẬP EXCEL */}
      {tab === 'excel' && (
        <div className="bg-white p-5 rounded-xl border border-stone-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-stone-900">Nhập danh mục & Tồn đầu kỳ từ Excel</h3>
              <p className="text-xs text-stone-500">
                Xem trước và kiểm tra lỗi từng dòng trước khi lưu vào hệ thống.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-stone-300 text-xs font-semibold hover:bg-stone-50 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Tải file mẫu (.xlsx)
            </button>
          </div>

          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleExcelFile}
            className="block w-full text-sm text-stone-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-[#1f4230] hover:file:bg-emerald-100"
          />

          {excelRows.length > 0 && (
            <div className="space-y-3">
              <div className="overflow-x-auto border border-stone-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="px-3 py-2">Dòng</th>
                      <th className="px-3 py-2">Mã NL</th>
                      <th className="px-3 py-2">Tên</th>
                      <th className="px-3 py-2">ĐVT</th>
                      <th className="px-3 py-2 text-right">Tồn đầu kỳ</th>
                      <th className="px-3 py-2">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {excelRows.map((r) => (
                      <tr key={r.rowNum} className={r.error ? 'bg-red-50' : ''}>
                        <td className="px-3 py-2">{r.rowNum}</td>
                        <td className="px-3 py-2 font-mono">{r.code}</td>
                        <td className="px-3 py-2">{r.name}</td>
                        <td className="px-3 py-2">{r.stock_unit}</td>
                        <td className="px-3 py-2 text-right">{formatNumberVN(r.opening_stock)}</td>
                        <td className="px-3 py-2">
                          {r.error ? (
                            <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                              <AlertCircle className="w-3.5 h-3.5" /> {r.error}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Hợp lệ
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {excelResult && (
                <p className="text-xs font-semibold text-[#1f4230] bg-emerald-50 p-2.5 rounded-lg">
                  {excelResult}
                </p>
              )}

              <button
                type="button"
                disabled={excelImporting || excelRows.every((r) => r.error)}
                onClick={handleConfirmExcelImport}
                className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-50 cursor-pointer"
              >
                {excelImporting
                  ? 'Đang nhập...'
                  : `Xác nhận nhập ${excelRows.filter((r) => !r.error).length} dòng hợp lệ`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
