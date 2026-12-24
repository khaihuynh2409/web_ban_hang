export interface PurchaseLineInput {
  materialId: string;
  purchaseQty: number;
  conversionFactor: number; // vd: 1 xâu = 48 viên -> 48
  unitPricePurchase: number;
}

export interface AllocatedPurchaseLine extends PurchaseLineInput {
  stockQty: number;
  lineValue: number;
  allocatedShipping: number;
  allocatedDiscount: number;
  effectiveTotalCost: number;
  effectiveUnitCostStock: number;
}

/**
 * Phân bổ phí ship và chiết khấu vào từng dòng theo tỷ lệ giá trị dòng.
 * Quy đổi đơn vị mua -> đơn vị kho (stockQty = purchaseQty * conversionFactor).
 */
export function allocatePurchaseCosts(
  lines: PurchaseLineInput[],
  shippingFee: number,
  discountAmount: number
): AllocatedPurchaseLine[] {
  if (lines.length === 0) return [];
  const cleanShip = Math.max(0, shippingFee);
  const cleanDiscount = Math.max(0, discountAmount);

  const lineValues = lines.map((l) => l.purchaseQty * l.unitPricePurchase);
  const subtotal = lineValues.reduce((s, v) => s + v, 0);

  return lines.map((l, idx) => {
    const stockQty = l.purchaseQty * l.conversionFactor;
    const lineValue = lineValues[idx];
    const ratio = subtotal > 0 ? lineValue / subtotal : 1 / lines.length;
    const allocatedShipping = cleanShip * ratio;
    const allocatedDiscount = cleanDiscount * ratio;
    const effectiveTotalCost = Math.max(0, lineValue + allocatedShipping - allocatedDiscount);
    const effectiveUnitCostStock =
      stockQty > 0 ? Math.round((effectiveTotalCost / stockQty) * 10000) / 10000 : 0;

    return {
      ...l,
      stockQty,
      lineValue,
      allocatedShipping,
      allocatedDiscount,
      effectiveTotalCost,
      effectiveUnitCostStock,
    };
  });
}

export type OrderStatus =
  | 'new'
  | 'confirmed'
  | 'in_progress'
  | 'shipping'
  | 'completed'
  | 'cancelled'
  | 'returned';

export interface OrderStockState {
  status: OrderStatus;
  stockDeductedAt: string | null;
  stockReturnedAt: string | null;
}

/**
 * Xác định thao tác kho hợp lệ khi chuyển trạng thái đơn hàng.
 * Đảm bảo không trừ kho 2 lần và không cộng lại kho 2 lần khi hủy/hoàn.
 */
export function resolveOrderStockTransition(
  current: OrderStockState,
  nextStatus: OrderStatus,
  returnMode?: 'restock' | 'wastage'
): 'deduct' | 'restock' | 'wastage_only' | 'none' {
  if (nextStatus === 'in_progress' && !current.stockDeductedAt) {
    return 'deduct';
  }
  if (
    (nextStatus === 'cancelled' || nextStatus === 'returned') &&
    current.stockDeductedAt &&
    !current.stockReturnedAt
  ) {
    if (!returnMode) {
      throw new Error('Vui lòng chọn nhập lại kho hoặc ghi hao hụt.');
    }
    return returnMode === 'restock' ? 'restock' : 'wastage_only';
  }
  return 'none';
}
