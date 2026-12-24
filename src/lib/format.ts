const VIETNAM_TZ = 'Asia/Ho_Chi_Minh';

/**
 * Hiển thị tiền VND dạng 85.362đ (làm tròn khi hiển thị, không làm tròn dữ liệu gốc).
 */
export function formatVnd(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num)) return '—';
  const rounded = Math.round(num);
  const absFormatted = new Intl.NumberFormat('vi-VN').format(Math.abs(rounded));
  return rounded < 0 ? `-${absFormatted}đ` : `${absFormatted}đ`;
}

/**
 * Hiển thị đơn giá có thể có phần lẻ (ví dụ 11,97đ/cm hoặc 2.493,8đ).
 */
export function formatUnitVnd(amount: number | string | null | undefined, unit?: string): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num)) return '—';
  const formatted = new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 2,
  }).format(num);
  return unit ? `${formatted}đ/${unit}` : `${formatted}đ`;
}

/**
 * Hiển thị biên lãi % (1 chữ số thập phân, ví dụ 49,5%). Nếu không hợp lệ trả về "—".
 */
export function formatMarginPercent(marginRatio: number | null | undefined): string {
  if (marginRatio === null || marginRatio === undefined || !Number.isFinite(marginRatio)) {
    return '—';
  }
  const percent = marginRatio * 100;
  return `${new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(percent)}%`;
}

export function formatNumberVN(value: number | string | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || value === '') return '0';
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

/**
 * Định dạng ngày dd/mm/yyyy theo múi giờ Asia/Ho_Chi_Minh.
 */
export function formatDateVN(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VIETNAM_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeVN(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VIETNAM_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
