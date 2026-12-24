import type { Profile, UserRole } from '@/types/database';

const SENSITIVE_COST_KEYS = new Set([
  'avg_cost',
  'last_import_price',
  'material_costs',
  'unit_cost',
  'total_cost',
  'gross_profit',
  'net_profit',
  'margin_ratio',
  'unit_price',
  'effective_unit_price',
  'hourly_labor_rate',
]);

/**
 * Bảo vệ tầng ứng dụng (defense-in-depth): loại bỏ hoàn toàn các trường giá nhập/giá vốn/lời lỗ
 * khi vai trò không phải là 'owner'.
 */
export function sanitizeForRole<T>(data: T, role: UserRole): T {
  if (role === 'owner' || data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForRole(item, role)) as unknown as T;
  }

  if (typeof data === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      if (SENSITIVE_COST_KEYS.has(key)) continue;
      cleaned[key] = sanitizeForRole(value, role);
    }
    return cleaned as T;
  }

  return data;
}

export function isOwnerRole(role: UserRole | null | undefined): boolean {
  return role === 'owner';
}

export function canAccessFinancials(profile: Pick<Profile, 'role' | 'is_active'> | null | undefined): boolean {
  return Boolean(profile && profile.is_active && profile.role === 'owner');
}
