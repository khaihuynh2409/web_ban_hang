'use client';

import { useState } from 'react';
import { Plus, Printer, X } from 'lucide-react';
import { formatDateTimeVN, formatNumberVN, formatVnd } from '@/lib/format';
import type { OrderStatus } from '@/lib/inventory';

interface OrderItemRow {
  id: string;
  variant_id: string;
  product_name_snapshot: string;
  size_label_snapshot: string;
  quantity: number;
  unit_selling_price: number;
  line_total: number;
  order_item_costs?: {
    unit_cost_snapshot: number;
    total_cost_snapshot: number;
    gross_profit_snapshot: number;
  } | null;
  product_variants?: {
    sku: string;
    variant_recipe_items?: {
      quantity: number;
      item_role: string;
      materials?: { code: string; name: string; stock_unit: string } | null;
    }[];
  } | null;
}

interface OrderRow {
  id: string;
  order_code: string;
  customer_name_snapshot: string;
  customer_phone_snapshot: string | null;
  shipping_address: string | null;
  channel: string;
  status: OrderStatus;
  discount_amount: number;
  shipping_fee_customer: number;
  final_amount: number;
  stock_deducted_at: string | null;
  stock_returned_at: string | null;
  return_resolution: string | null;
  created_at: string;
  order_items?: OrderItemRow[];
}

interface VariantOption {
  id: string;
  sku: string;
  size_label: string;
  selling_price: number;
  products?: { code: string; name: string } | null;
}

interface CustomerOption {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Mới',
  confirmed: 'Đã xác nhận',
  in_progress: 'Đang làm',
  shipping: 'Đang giao',
  completed: 'Hoàn tất',
  cancelled: 'Hủy',
  returned: 'Hoàn hàng',
};

const CHANNEL_LABELS: Record<string, string> = {
  zalo: 'Zalo',
  facebook: 'Facebook',
  shopee: 'Shopee',
  tiktok: 'TikTok',
  direct: 'Bán trực tiếp',
  other: 'Khác',
};

export function OrdersClient({
  isOwner,
  initialOrders,
  variants,
  customers,
}: {
  isOwner: boolean;
  initialOrders: OrderRow[];
  variants: VariantOption[];
  customers: CustomerOption[];
}) {
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal tạo đơn tay
  const [customerId, setCustomerId] = useState('');
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [address, setAddress] = useState('');
  const [channel, setChannel] = useState('zalo');
  const [discount, setDiscount] = useState('0');
  const [shipCust, setShipCust] = useState('0');
  const [items, setItems] = useState([
    {
      variant_id: variants[0]?.id ?? '',
      quantity: '1',
      unit_selling_price: String(variants[0]?.selling_price ?? 0),
    },
  ]);

  // Modal hỏi nhập kho hay hao hụt khi hủy/hoàn đơn đã trừ kho
  const [returnModal, setReturnModal] = useState<{
    order: OrderRow;
    nextStatus: 'cancelled' | 'returned';
  } | null>(null);
  const [restockPackaging, setRestockPackaging] = useState(false);

  // Phiếu in (làm hàng / giao hàng)
  const [printSlip, setPrintSlip] = useState<{
    type: 'production' | 'delivery';
    order: OrderRow;
  } | null>(null);

  const filteredOrders = orders.filter(
    (o) => statusFilter === 'all' || o.status === statusFilter
  );

  async function reloadOrders() {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const json = await res.json();
      setOrders(json.orders ?? []);
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payloadItems = items.map((it) => {
      const v = variants.find((x) => x.id === it.variant_id);
      return {
        variant_id: it.variant_id,
        product_name_snapshot: v?.products?.name ?? '',
        size_label_snapshot: v?.size_label ?? '',
        quantity: Number(it.quantity),
        unit_selling_price: Number(it.unit_selling_price),
      };
    });

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: customerId || null,
        customer_name_snapshot: custName || 'Khách lẻ',
        customer_phone_snapshot: custPhone,
        shipping_address: address,
        channel,
        discount_amount: Number(discount || 0),
        shipping_fee_customer: Number(shipCust || 0),
        items: payloadItems,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Không thể tạo đơn.');
      return;
    }
    setCreateOpen(false);
    await reloadOrders();
  }

  async function changeStatus(order: OrderRow, nextStatus: OrderStatus) {
    setError(null);
    if (
      (nextStatus === 'cancelled' || nextStatus === 'returned') &&
      order.stock_deducted_at &&
      !order.stock_returned_at
    ) {
      setReturnModal({ order, nextStatus });
      return;
    }

    const res = await fetch(`/api/orders/${order.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Không thể cập nhật trạng thái.');
      return;
    }
    await reloadOrders();
  }

  async function confirmReturn(mode: 'restock' | 'wastage') {
    if (!returnModal) return;
    setError(null);
    const res = await fetch(`/api/orders/${returnModal.order.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: returnModal.nextStatus,
        return_mode: mode,
        restock_packaging: restockPackaging,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Lỗi xử lý hoàn kho.');
      return;
    }
    setReturnModal(null);
    await reloadOrders();
  }

  function triggerPrint(type: 'production' | 'delivery', order: OrderRow) {
    setPrintSlip({ type, order });
    setTimeout(() => window.print(), 150);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Đơn hàng</h2>
          <p className="text-sm text-stone-500">
            Trừ kho tự động khi chuyển sang &quot;Đang làm&quot; và chốt cố định giá vốn tại thời điểm trừ kho.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo đơn hàng</span>
        </button>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap gap-1.5 print:hidden">
        <button
          onClick={() => setStatusFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            statusFilter === 'all' ? 'bg-[#1f4230] text-white' : 'bg-white border border-stone-200'
          }`}
        >
          Tất cả
        </button>
        {Object.entries(STATUS_LABELS).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setStatusFilter(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              statusFilter === k ? 'bg-[#1f4230] text-white' : 'bg-white border border-stone-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs print:hidden">
          {error}
        </div>
      )}

      {/* Danh sách đơn */}
      <div className="space-y-3 print:hidden">
        {filteredOrders.map((o) => {
          const totalCost = isOwner
            ? (o.order_items ?? []).reduce(
                (s, it) => s + Number(it.order_item_costs?.total_cost_snapshot ?? 0),
                0
              )
            : 0;
          const grossProfit = isOwner && o.stock_deducted_at ? Number(o.final_amount) - totalCost : null;

          return (
            <div key={o.id} className="bg-white p-4 rounded-xl border border-stone-200 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#1f4230] text-sm">{o.order_code}</span>
                    <span className="px-2 py-0.5 rounded bg-stone-100 text-xs font-medium">
                      {CHANNEL_LABELS[o.channel] ?? o.channel}
                    </span>
                    <span className="text-xs text-stone-500">{formatDateTimeVN(o.created_at)}</span>
                    {o.stock_deducted_at && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                        Đã trừ kho
                      </span>
                    )}
                    {o.stock_returned_at && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[11px] font-semibold">
                        {o.return_resolution === 'restock' ? 'Đã nhập lại kho' : 'Đã ghi hao hụt'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-stone-900 mt-1">
                    {o.customer_name_snapshot}{' '}
                    {o.customer_phone_snapshot ? `• ${o.customer_phone_snapshot}` : ''}
                  </p>
                  {o.shipping_address && (
                    <p className="text-xs text-stone-500">{o.shipping_address}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={o.status}
                    onChange={(e) => changeStatus(o, e.target.value as OrderStatus)}
                    className="px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold bg-white"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => triggerPrint('production', o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-medium hover:bg-stone-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Phiếu làm
                  </button>
                  <button
                    onClick={() => triggerPrint('delivery', o)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-medium hover:bg-stone-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Phiếu giao
                  </button>
                </div>
              </div>

              <div className="text-xs text-stone-700 border-t border-stone-100 pt-2 space-y-1">
                {(o.order_items ?? []).map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span>
                      {it.product_name_snapshot} ({it.size_label_snapshot}) × {it.quantity}
                    </span>
                    <span className="font-semibold">{formatVnd(it.line_total)}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-end gap-4 border-t border-stone-100 pt-2 text-xs">
                <span>
                  Thực thu: <strong className="text-[#1f4230]">{formatVnd(o.final_amount)}</strong>
                </span>
                {isOwner && o.stock_deducted_at && (
                  <>
                    <span>
                      Giá vốn chốt: <strong>{formatVnd(totalCost)}</strong>
                    </span>
                    <span>
                      Lãi gộp:{' '}
                      <strong className={grossProfit && grossProfit < 0 ? 'text-red-600' : 'text-emerald-700'}>
                        {formatVnd(grossProfit)}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal tạo đơn hàng */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="font-bold text-stone-900">Tạo đơn hàng thủ công</h3>
              <button onClick={() => setCreateOpen(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Chọn khách cũ</label>
                  <select
                    value={customerId}
                    onChange={(e) => {
                      const c = customers.find((x) => x.id === e.target.value);
                      setCustomerId(e.target.value);
                      if (c) {
                        setCustName(c.name);
                        setCustPhone(c.phone ?? '');
                        setAddress(c.address ?? '');
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                  >
                    <option value="">-- Khách mới --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.phone ? `(${c.phone})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Kênh bán</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                  >
                    {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Tên khách *</label>
                  <input
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">SĐT</label>
                  <input
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Địa chỉ giao</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase">Sản phẩm</span>
                  <button
                    type="button"
                    onClick={() =>
                      variants[0] &&
                      setItems((prev) => [
                        ...prev,
                        {
                          variant_id: variants[0].id,
                          quantity: '1',
                          unit_selling_price: String(variants[0].selling_price),
                        },
                      ])
                    }
                    className="text-xs font-semibold text-[#1f4230] cursor-pointer"
                  >
                    + Thêm món
                  </button>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <select
                      value={it.variant_id}
                      onChange={(e) => {
                        const v = variants.find((x) => x.id === e.target.value);
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  variant_id: e.target.value,
                                  unit_selling_price: String(v?.selling_price ?? 0),
                                }
                              : x
                          )
                        );
                      }}
                      className="col-span-7 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      {variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.products?.name} - {v.size_label} ({v.sku})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                        )
                      }
                      className="col-span-2 px-2 py-2 rounded-lg border border-stone-300 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      value={it.unit_selling_price}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, unit_selling_price: e.target.value } : x
                          )
                        )
                      }
                      className="col-span-3 px-2 py-2 rounded-lg border border-stone-300 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Giảm giá (đ)</label>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Ship thu khách (đ)</label>
                  <input
                    type="number"
                    min="0"
                    value={shipCust}
                    onChange={(e) => setShipCust(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold cursor-pointer"
                >
                  Tạo đơn
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal hỏi nhập kho hay hao hụt khi hủy/hoàn đơn đã trừ kho */}
      {returnModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-stone-900">
              Xử lý tồn kho cho đơn {returnModal.order.order_code}
            </h3>
            <p className="text-sm text-stone-600">
              Đơn hàng này đã trừ kho nguyên liệu trước đó. Khi chuyển sang{' '}
              <strong>{STATUS_LABELS[returnModal.nextStatus]}</strong>, bạn muốn xử lý thế nào?
            </p>
            <label className="flex items-center gap-2 text-xs text-stone-700">
              <input
                type="checkbox"
                checked={restockPackaging}
                onChange={(e) => setRestockPackaging(e.target.checked)}
              />
              <span>Nhập lại cả bao bì (hộp/túi) nếu chọn Nhập lại kho</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                onClick={() => confirmReturn('restock')}
                className="flex-1 py-2.5 rounded-lg bg-[#1f4230] text-white text-xs font-semibold cursor-pointer"
              >
                Nhập lại kho
              </button>
              <button
                onClick={() => confirmReturn('wastage')}
                className="flex-1 py-2.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              >
                Ghi nhận hao hụt
              </button>
              <button
                onClick={() => setReturnModal(null)}
                className="px-4 py-2.5 rounded-lg border border-stone-300 text-xs"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vùng In Phiếu làm hàng / Phiếu giao */}
      {printSlip && (
        <div className="hidden print:block p-6 text-black">
          <h1 className="text-lg font-bold mb-1">
            {printSlip.type === 'production' ? 'PHIẾU LÀM HÀNG (NỘI BỘ)' : 'PHIẾU GIAO HÀNG'}
          </h1>
          <p className="text-sm mb-3">
            Mã đơn: <strong>{printSlip.order.order_code}</strong> • Ngày:{' '}
            {formatDateTimeVN(printSlip.order.created_at)}
          </p>
          <p className="text-sm mb-3">
            Khách hàng: {printSlip.order.customer_name_snapshot} •{' '}
            {printSlip.order.customer_phone_snapshot || ''}
            <br />
            Địa chỉ: {printSlip.order.shipping_address || '—'}
          </p>
          <table className="w-full text-sm border-collapse border border-black">
            <thead>
              <tr>
                <th className="border border-black p-2 text-left">Sản phẩm / Size</th>
                <th className="border border-black p-2 text-right">SL</th>
                {printSlip.type === 'production' ? (
                  <th className="border border-black p-2 text-left">Nguyên liệu cần lấy</th>
                ) : (
                  <th className="border border-black p-2 text-right">Thành tiền</th>
                )}
              </tr>
            </thead>
            <tbody>
              {(printSlip.order.order_items ?? []).map((it) => (
                <tr key={it.id}>
                  <td className="border border-black p-2">
                    {it.product_name_snapshot} ({it.size_label_snapshot})
                  </td>
                  <td className="border border-black p-2 text-right">{it.quantity}</td>
                  {printSlip.type === 'production' ? (
                    <td className="border border-black p-2 text-xs">
                      {(it.product_variants?.variant_recipe_items ?? [])
                        .map(
                          (r) =>
                            `${r.materials?.code}: ${formatNumberVN(Number(r.quantity) * it.quantity)} ${r.materials?.stock_unit}`
                        )
                        .join(', ')}
                    </td>
                  ) : (
                    <td className="border border-black p-2 text-right">
                      {formatVnd(it.line_total)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {printSlip.type === 'delivery' && (
            <p className="text-right font-bold mt-3">
              Tổng thu khách: {formatVnd(Number(printSlip.order.final_amount) + Number(printSlip.order.shipping_fee_customer))}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
