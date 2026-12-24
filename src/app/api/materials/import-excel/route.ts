import { NextRequest, NextResponse } from 'next/server';
import { getApiAuthContext } from '@/lib/api-auth';

interface ExcelMaterialRow {
  code: string;
  name: string;
  category?: string;
  size_spec?: string;
  color?: string;
  stock_unit: string;
  min_stock_alert?: number;
  opening_stock?: number;
  avg_cost?: number;
}

export async function POST(req: NextRequest) {
  const auth = await getApiAuthContext();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;
  const body = await req.json();
  const rows: ExcelMaterialRow[] = Array.isArray(body.rows) ? body.rows : [];

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Không có dòng dữ liệu hợp lệ để nhập.' }, { status: 400 });
  }

  let importedCount = 0;
  const errors: { row: number; message: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const code = String(r.code ?? '').trim().toUpperCase();
    const name = String(r.name ?? '').trim();
    const stockUnit = String(r.stock_unit ?? '').trim();
    const openingStock = Number(r.opening_stock ?? 0);

    if (!code || !name || !stockUnit) {
      errors.push({ row: i + 1, message: 'Thiếu Mã, Tên hoặc ĐVT.' });
      continue;
    }

    const { data: mat, error: upErr } = await supabase
      .from('materials')
      .upsert(
        {
          code,
          name,
          category: r.category || 'khac',
          size_spec: r.size_spec || null,
          color: r.color || null,
          stock_unit: stockUnit,
          min_stock_alert: Math.max(0, Number(r.min_stock_alert ?? 0)),
        },
        { onConflict: 'code' }
      )
      .select('id, current_stock')
      .single();

    if (upErr || !mat) {
      errors.push({ row: i + 1, message: upErr?.message ?? 'Lỗi lưu vật liệu.' });
      continue;
    }

    if (openingStock > 0 && Number(mat.current_stock) === 0) {
      await supabase.rpc('rpc_adjust_stock', {
        p_material_id: mat.id,
        p_movement_type: 'opening_stock',
        p_quantity_delta: openingStock,
        p_reason: 'Nhập tồn đầu kỳ từ Excel',
      });
    }

    if (profile.role === 'owner' && r.avg_cost !== undefined && Number(r.avg_cost) >= 0) {
      await supabase.from('material_costs').upsert({
        material_id: mat.id,
        avg_cost: Number(r.avg_cost),
        last_import_price: Number(r.avg_cost),
      });
    }

    importedCount++;
  }

  return NextResponse.json({ importedCount, errors });
}
