import { requireOwnerSession } from '@/lib/auth';
import { formatDateTimeVN } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export default async function AuditAndBackupPage() {
  await requireOwnerSession();
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from('audit_logs')
    .select('*, profiles(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Nhật ký hệ thống & Sao lưu</h2>
        <p className="text-sm text-stone-500">
          Theo dõi lịch sử thao tác của Chủ & Nhân viên và hướng dẫn sao lưu/khôi phục dữ liệu.
        </p>
      </div>

      <div className="bg-emerald-950/5 border border-emerald-900/15 rounded-xl p-5 space-y-2 text-sm text-stone-800">
        <h3 className="font-bold text-[#1f4230]">Hướng dẫn sao lưu & khôi phục dữ liệu</h3>
        <ul className="list-disc pl-5 space-y-1 text-xs text-stone-700">
          <li>
            <strong>Sao lưu nhanh bảng số liệu:</strong> Vào mục <strong>Báo cáo</strong> → bấm{' '}
            <em>Xuất Excel (.xlsx)</em> định kỳ hàng tuần.
          </li>
          <li>
            <strong>Sao lưu toàn bộ CSDL Supabase:</strong> Vào Supabase Dashboard →{' '}
            <strong>Project Settings → Database → Backups</strong> (hoặc dùng lệnh{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">pg_dump</code> với Connection String trong mục README).
          </li>
          <li>
            <strong>Khôi phục:</strong> Dùng lệnh <code className="bg-white px-1.5 py-0.5 rounded border">psql</code> nạp lại file <code>.sql</code> đã sao lưu vào dự án Supabase mới.
          </li>
        </ul>
      </div>

      <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
            <tr>
              <th className="px-4 py-2.5">Thời gian</th>
              <th className="px-4 py-2.5">Người thực hiện</th>
              <th className="px-4 py-2.5">Hành động</th>
              <th className="px-4 py-2.5">Bảng</th>
              <th className="px-4 py-2.5">Nội dung</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {(logs ?? []).map((log: Record<string, unknown>) => {
              const actor = log.profiles as { full_name?: string; email?: string } | null;
              return (
                <tr key={String(log.id)}>
                  <td className="px-4 py-2.5">{formatDateTimeVN(String(log.created_at))}</td>
                  <td className="px-4 py-2.5">{actor?.full_name || actor?.email || 'Hệ thống'}</td>
                  <td className="px-4 py-2.5 font-mono">{String(log.action)}</td>
                  <td className="px-4 py-2.5 font-mono">{String(log.table_name)}</td>
                  <td className="px-4 py-2.5">{String(log.summary ?? '—')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
