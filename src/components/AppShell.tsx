'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  Building2,
  Calculator,
  Gem,
  History,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

interface AppShellProps {
  profile: Profile;
  children: React.ReactNode;
}

export function AppShell({ profile, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isOwner = profile.role === 'owner';

  const navItems = [
    { href: '/', label: 'Tổng quan', icon: LayoutDashboard, ownerOnly: false },
    { href: '/don-hang', label: 'Đơn hàng', icon: ShoppingBag, ownerOnly: false },
    { href: '/khach-hang', label: 'Khách hàng', icon: UserCheck, ownerOnly: false },
    { href: '/vat-lieu', label: 'Vật liệu', icon: Boxes, ownerOnly: false },
    { href: '/nhap-hang', label: 'Nhập hàng & Kho', icon: PackagePlus, ownerOnly: false },
    { href: '/san-pham', label: 'Sản phẩm & Công thức', icon: Gem, ownerOnly: false },
    { href: '/bang-tinh', label: 'Bảng tính sản phẩm', icon: Calculator, ownerOnly: false },
    { href: '/bang-tinh-nl', label: 'Bảng tính nguyên liệu', icon: Calculator, ownerOnly: true },
    { href: '/nha-cung-cap', label: 'Nhà cung cấp', icon: Building2, ownerOnly: true },
    { href: '/chi-phi', label: 'Chi phí', icon: Receipt, ownerOnly: true },
    { href: '/bao-cao', label: 'Báo cáo lời/lỗ', icon: BarChart3, ownerOnly: true },
    { href: '/nhan-su', label: 'Nhân sự & Cài đặt', icon: Users, ownerOnly: true },
    { href: '/nhat-ky', label: 'Nhật ký & Sao lưu', icon: History, ownerOnly: true },
    { href: '/bao-mat', label: 'Bảo mật 2FA', icon: ShieldCheck, ownerOnly: false },
  ].filter((item) => !item.ownerOnly || isOwner);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/dang-nhap');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#fafaf8]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#1f4230] text-white print:hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <p className="text-xs uppercase tracking-wider text-emerald-200/80 font-medium">
            Quản lý nội bộ
          </p>
          <h1 className="text-lg font-bold mt-0.5 text-white">Shop Vòng Tay</h1>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="mb-3">
            <p className="text-sm font-semibold truncate">{profile.full_name || profile.email}</p>
            <p className="text-xs text-emerald-200/80">
              {isOwner ? 'Chủ shop (Toàn quyền)' : 'Nhân viên (Đơn & Kho)'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-[#1f4230] text-white shadow-sm print:hidden">
        <div>
          <h1 className="text-base font-bold">Shop Vòng Tay</h1>
          <p className="text-[11px] text-emerald-200/80">
            {profile.full_name || profile.email} • {isOwner ? 'Chủ shop' : 'Nhân viên'}
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
          aria-label="Đăng xuất"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8 print:pl-0 print:pb-0">
        <div className="max-w-7xl mx-auto p-4 md:p-6">{children}</div>
      </main>

      {/* Mobile Bottom Nav (scrollable horizontally so all routes are accessible on phone) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-stone-200 flex overflow-x-auto py-1.5 px-2 gap-1 print:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium shrink-0 ${
                active ? 'text-[#1f4230]' : 'text-stone-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
