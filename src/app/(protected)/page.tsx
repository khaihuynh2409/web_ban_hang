import Link from 'next/link';
import { AlertTriangle, Boxes, Building2, ShieldCheck, Users } from 'lucide-react';
import { requireActiveSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export default async function DashboardPage() {
  const { profile } = await requireActiveSession();
  const isOwner = profile.role === 'owner';
  const supabase = await createClient();

  const { data: materials } = await supabase
    .from('materials')
    .select('id, code, name, current_stock, min_stock_alert, stock_unit');

  const allMaterials = materials ?? [];
  const lowStock = allMaterials.filter(
    (m) => Number(m.current_stock) <= Number(m.min_stock_alert)
  );

  let supplierCount = 0;
  if (isOwner) {
    const { count } = await supabase
      .from('suppliers')
      .select('id', { count: 'exact', head: true });
    supplierCount = count ?? 0;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-stone-900">
          Xin chào, {profile.full_name || profile.email}
        </h2>
        <p className="text-sm text-stone-500 mt-1">
          Giai đoạn 1: Quản lý phân quyền, bảo mật 2 lớp, danh mục vật liệu và nhà cung cấp.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link
          href="/vat-lieu"
          className="p-5 bg-white rounded-xl border border-stone-200 hover:border-[#1f4230] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-500">Tổng vật liệu</span>
            <Boxes className="w-5 h-5 text-[#1f4230]" />
          </div>
          <p className="text-2xl font-bold text-stone-900 mt-2">{allMaterials.length}</p>
          <p className="text-xs text-stone-500 mt-1">Xem danh mục & tồn kho hiện tại</p>
        </Link>

        <Link
          href="/vat-lieu?lowStock=1"
          className="p-5 bg-white rounded-xl border border-stone-200 hover:border-amber-500 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-500">Sắp hết hàng</span>
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">{lowStock.length}</p>
          <p className="text-xs text-stone-500 mt-1">Vật liệu chạm mức tồn tối thiểu</p>
        </Link>

        {isOwner ? (
          <Link
            href="/nha-cung-cap"
            className="p-5 bg-white rounded-xl border border-stone-200 hover:border-[#1f4230] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-stone-500">Nhà cung cấp</span>
              <Building2 className="w-5 h-5 text-[#1f4230]" />
            </div>
            <p className="text-2xl font-bold text-stone-900 mt-2">{supplierCount}</p>
            <p className="text-xs text-stone-500 mt-1">Liên hệ & lịch sử giá nhập</p>
          </Link>
        ) : (
          <Link
            href="/bao-mat"
            className="p-5 bg-white rounded-xl border border-stone-200 hover:border-[#1f4230] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-stone-500">Bảo mật tài khoản</span>
              <ShieldCheck className="w-5 h-5 text-[#1f4230]" />
            </div>
            <p className="text-base font-semibold text-stone-900 mt-2">Xác thực 2 lớp</p>
            <p className="text-xs text-stone-500 mt-1">Bật 2FA & đổi mật khẩu</p>
          </Link>
        )}
      </div>

      {isOwner && (
        <div className="p-4 rounded-xl bg-emerald-950/5 border border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-[#1f4230] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-stone-900">
                Quản lý nhân viên & Cài đặt shop
              </p>
              <p className="text-xs text-stone-600">
                Tạo tài khoản nhân viên (ẩn hoàn toàn giá nhập, giá vốn, lời lỗ) và bật 2FA cho tài khoản Chủ.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href="/nhan-su"
              className="px-3 py-2 rounded-lg bg-[#1f4230] text-white text-xs font-semibold hover:bg-[#173324]"
            >
              Nhân sự & Cài đặt
            </Link>
            <Link
              href="/bao-mat"
              className="px-3 py-2 rounded-lg bg-white border border-stone-300 text-stone-800 text-xs font-semibold hover:bg-stone-50"
            >
              Cài 2FA
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
