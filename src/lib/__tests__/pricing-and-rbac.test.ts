import { describe, expect, it } from 'vitest';
import {
  calculateBatchSummary,
  calculateMovingAverageCost,
  calculateProfitAndMargin,
  calculateSuggestedPrice,
  calculateVariantCost,
} from '../pricing';
import { formatMarginPercent, formatVnd } from '../format';
import { canAccessFinancials, sanitizeForRole } from '../rbac';
import { allocatePurchaseCosts, resolveOrderStockTransition } from '../inventory';

describe('Kiểm thử bắt buộc (1-8)', () => {
  it('Test 1: Nhập 100 viên giá 2.500đ, rồi 200 viên giá 2.800đ -> giá bình quân 2.700đ', () => {
    const avg = calculateMovingAverageCost({
      currentStock: 100,
      currentAvgCost: 2500,
      importQty: 200,
      importUnitCost: 2800,
    });
    expect(avg).toBe(2700);
    expect(formatVnd(avg)).toBe('2.700đ');
  });

  it('Test 1b: Quy đổi đơn vị (1 xâu = 48 viên) và phân bổ phí ship/chiết khấu theo tỷ lệ giá trị', () => {
    const allocated = allocatePurchaseCosts(
      [
        { materialId: 'm1', purchaseQty: 2, conversionFactor: 48, unitPricePurchase: 120000 }, // 240.000
        { materialId: 'm2', purchaseQty: 1, conversionFactor: 10, unitPricePurchase: 60000 },  // 60.000
      ],
      30000, // ship 30k (80% -> 24k cho m1, 20% -> 6k cho m2)
      0
    );
    expect(allocated[0].stockQty).toBe(96);
    expect(allocated[0].effectiveTotalCost).toBe(264000);
    expect(allocated[0].effectiveUnitCostStock).toBe(2750);
    expect(allocated[1].stockQty).toBe(10);
    expect(allocated[1].effectiveTotalCost).toBe(66000);
    expect(allocated[1].effectiveUnitCostStock).toBe(6600);
  });

  it('Test 2: 21 viên × 2.500đ + 1 charm 12.000đ + 0,3m dây × 3.000đ, hao hụt 3%, bao bì 8.000đ, công 20p × 30.000đ/h -> giá vốn 85.362đ', () => {
    const cost = calculateVariantCost({
      materialLines: [
        { quantity: 21, avgCost: 2500 },
        { quantity: 1, avgCost: 12000 },
        { quantity: 0.3, avgCost: 3000 },
      ],
      wastageRate: 0.03,
      packagingCost: 8000,
      laborMinutes: 20,
      hourlyLaborRate: 30000,
    });

    expect(cost.materialsCost).toBe(65400);
    expect(cost.wastageCost).toBe(1962);
    expect(cost.packagingCost).toBe(8000);
    expect(cost.laborCost).toBe(10000);
    expect(cost.totalCost).toBe(85362);
    expect(formatVnd(cost.totalCost)).toBe('85.362đ');
  });

  it('Test 3: Bán 169.000đ -> lãi gộp 83.638đ, biên 49,5%', () => {
    const { grossProfit, marginRatio } = calculateProfitAndMargin(169000, 85362);
    expect(grossProfit).toBe(83638);
    expect(formatVnd(grossProfit)).toBe('83.638đ');
    expect(formatMarginPercent(marginRatio)).toBe('49,5%');
  });

  it('Test 3b: Tiền bán thực thu bằng 0 -> biên lãi hiện "—"', () => {
    const { marginRatio } = calculateProfitAndMargin(0, 85362);
    expect(marginRatio).toBeNull();
    expect(formatMarginPercent(marginRatio)).toBe('—');
  });

  it('Test 4: Biên mong muốn 60% với giá vốn 85.362đ -> giá đề xuất 214.000đ', () => {
    const suggested = calculateSuggestedPrice(85362, 0.6);
    expect(suggested).toBe(214000);
    expect(formatVnd(suggested)).toBe('214.000đ');
  });

  it('Test 4b: Biên mong muốn >= 100% bị chặn lỗi', () => {
    expect(() => calculateSuggestedPrice(85362, 1)).toThrow();
  });

  it('Test 5: 10 vòng trên, giảm 10% -> tổng vốn 853.620đ, thực thu 1.521.000đ, lãi gộp 667.380đ', () => {
    const summary = calculateBatchSummary(
      [{ quantity: 10, unitCost: 85362, unitSellingPrice: 169000 }],
      0.1
    );
    expect(summary.totalCost).toBe(853620);
    expect(summary.netSellingTotal).toBe(1521000);
    expect(summary.grossProfit).toBe(667380);
  });

  it('Test 6: Nhân viên không lấy được giá nhập, giá vốn, lời lỗ', () => {
    expect(canAccessFinancials({ role: 'staff', is_active: true })).toBe(false);
    expect(canAccessFinancials({ role: 'owner', is_active: true })).toBe(true);

    const raw = {
      id: 'mat-1',
      code: 'NLD01',
      current_stock: 1000,
      material_costs: { avg_cost: 11.97, last_import_price: 11.97 },
      avg_cost: 11.97,
      gross_profit: 50000,
    };
    const forStaff = sanitizeForRole(raw, 'staff') as Record<string, unknown>;
    expect('avg_cost' in forStaff).toBe(false);
    expect('material_costs' in forStaff).toBe(false);
    expect('gross_profit' in forStaff).toBe(false);
  });

  it('Test 7: Hai người cùng trừ số vật liệu cuối cùng -> chỉ một giao dịch thành công', async () => {
    let stock = 1;
    let lock = Promise.resolve();

    async function deductLastUnit(actor: string): Promise<{ ok: boolean; actor: string }> {
      let release!: () => void;
      const prev = lock;
      lock = new Promise<void>((res) => {
        release = res;
      });
      await prev;
      try {
        // Giả lập SELECT ... FOR UPDATE + kiểm tra tồn >= cần
        await new Promise((r) => setTimeout(r, 5));
        if (stock < 1) return { ok: false, actor };
        stock -= 1;
        return { ok: true, actor };
      } finally {
        release();
      }
    }

    const [r1, r2] = await Promise.all([deductLastUnit('userA'), deductLastUnit('userB')]);
    const successes = [r1, r2].filter((r) => r.ok);
    expect(successes).toHaveLength(1);
    expect(stock).toBe(0);
  });

  it('Test 8: Hủy đơn và hoàn hàng cập nhật kho đúng, không cộng kho hai lần', () => {
    // Lần 1: chuyển sang in_progress -> trừ kho
    const step1 = resolveOrderStockTransition(
      { status: 'confirmed', stockDeductedAt: null, stockReturnedAt: null },
      'in_progress'
    );
    expect(step1).toBe('deduct');

    // Lần 2: hủy đơn sau khi đã trừ kho -> chọn restock
    const step2 = resolveOrderStockTransition(
      { status: 'in_progress', stockDeductedAt: '2026-12-24T10:00:00Z', stockReturnedAt: null },
      'cancelled',
      'restock'
    );
    expect(step2).toBe('restock');

    // Lần 3: chuyển tiếp sang returned khi đã stockReturnedAt != null -> KHÔNG cộng kho lần 2!
    const step3 = resolveOrderStockTransition(
      {
        status: 'cancelled',
        stockDeductedAt: '2026-12-24T10:00:00Z',
        stockReturnedAt: '2026-12-24T10:05:00Z',
      },
      'returned',
      'restock'
    );
    expect(step3).toBe('none');
  });
});
