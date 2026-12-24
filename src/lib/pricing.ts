/**
 * Các công thức tính giá vốn, giá bình quân, biên lãi và giá đề xuất.
 * Giữ độ chính xác cao, chỉ làm tròn theo đúng quy tắc nghiệp vụ.
 */

export interface MovingAvgInput {
  currentStock: number;
  currentAvgCost: number;
  importQty: number;
  importUnitCost: number;
}

/**
 * Giá bình quân mới = (tồn × giá cũ + số nhập × giá nhập đã gồm phí) ÷ (tồn + số nhập)
 */
export function calculateMovingAverageCost(input: MovingAvgInput): number {
  const { currentStock, currentAvgCost, importQty, importUnitCost } = input;
  if (importQty < 0 || currentStock < 0) {
    throw new Error('Số lượng tồn và số lượng nhập không được âm.');
  }
  const totalQty = currentStock + importQty;
  if (totalQty === 0) return 0;
  const totalValue = currentStock * currentAvgCost + importQty * importUnitCost;
  // Làm tròn tới 4 chữ số thập phân giống numeric(18,4) trong PostgreSQL
  return Math.round((totalValue / totalQty) * 10000) / 10000;
}

export interface RecipeLineInput {
  quantity: number;
  avgCost: number;
}

export interface VariantCostInput {
  materialLines: RecipeLineInput[];
  wastageRate: number; // mặc định 0.03 (3%)
  packagingCost: number;
  laborMinutes: number;
  hourlyLaborRate: number;
}

export interface VariantCostResult {
  materialsCost: number;
  wastageCost: number;
  packagingCost: number;
  laborCost: number;
  totalCost: number;
}

/**
 * Vật liệu = tổng (số lượng × giá bình quân), không gồm bao bì
 * Hao hụt = vật liệu × tỷ lệ hao hụt
 * Công = số phút ÷ 60 × đơn giá giờ
 * Giá vốn = vật liệu + hao hụt + bao bì + công
 */
export function calculateVariantCost(input: VariantCostInput): VariantCostResult {
  if (input.wastageRate < 0 || input.wastageRate >= 1) {
    throw new Error('Tỷ lệ hao hụt phải nằm trong khoảng [0, 1).');
  }
  const materialsCost = input.materialLines.reduce(
    (sum, line) => sum + line.quantity * line.avgCost,
    0
  );
  const wastageCost = materialsCost * input.wastageRate;
  const laborCost = (input.laborMinutes / 60) * input.hourlyLaborRate;
  const totalCost = materialsCost + wastageCost + input.packagingCost + laborCost;

  return {
    materialsCost,
    wastageCost,
    packagingCost: input.packagingCost,
    laborCost,
    totalCost,
  };
}

export interface ProfitResult {
  grossProfit: number;
  marginRatio: number | null; // null nếu tiền bán thực thu == 0 (hiển thị "—")
}

/**
 * Lãi gộp = tiền bán thực thu − giá vốn
 * Biên lãi = lãi ÷ tiền bán thực thu (nếu bằng 0 thì trả về null để hiện "—")
 */
export function calculateProfitAndMargin(sellingAmount: number, totalCost: number): ProfitResult {
  const grossProfit = sellingAmount - totalCost;
  if (sellingAmount === 0) {
    return { grossProfit, marginRatio: null };
  }
  return {
    grossProfit,
    marginRatio: grossProfit / sellingAmount,
  };
}

/**
 * Giá đề xuất = giá vốn ÷ (1 − biên lãi mong muốn), làm tròn lên 1.000đ.
 * Biên lãi mong muốn phải < 100% (tức < 1).
 */
export function calculateSuggestedPrice(totalCost: number, targetMarginRatio: number): number {
  if (targetMarginRatio < 0 || targetMarginRatio >= 1) {
    throw new Error('Biên lãi mong muốn phải nhỏ hơn 100%.');
  }
  if (totalCost <= 0) return 0;
  const rawPrice = totalCost / (1 - targetMarginRatio);
  // Làm tròn lên bội số 1.000đ (tránh sai số float kiểu 214000.00000000003)
  const clean = Math.round(rawPrice * 10000) / 10000;
  return Math.ceil(clean / 1000) * 1000;
}

export interface BatchItemInput {
  quantity: number;
  unitCost: number;
  unitSellingPrice: number;
}

export interface BatchSummary {
  totalCost: number;
  grossSellingTotal: number;
  discountAmount: number;
  netSellingTotal: number;
  grossProfit: number;
  marginRatio: number | null;
}

export function calculateBatchSummary(
  items: BatchItemInput[],
  discountPercent = 0,
  discountFixed = 0
): BatchSummary {
  const totalCost = items.reduce((s, item) => s + item.quantity * item.unitCost, 0);
  const grossSellingTotal = items.reduce(
    (s, item) => s + item.quantity * item.unitSellingPrice,
    0
  );
  const discountAmount = grossSellingTotal * discountPercent + discountFixed;
  const netSellingTotal = grossSellingTotal - discountAmount;
  const { grossProfit, marginRatio } = calculateProfitAndMargin(netSellingTotal, totalCost);

  return {
    totalCost,
    grossSellingTotal,
    discountAmount,
    netSellingTotal,
    grossProfit,
    marginRatio,
  };
}
