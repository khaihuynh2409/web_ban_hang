'use client';

import { useState } from 'react';
import { AlertTriangle, Plus, Save, Trash2, X } from 'lucide-react';
import { formatMarginPercent, formatNumberVN, formatVnd } from '@/lib/format';
import {
  calculateProfitAndMargin,
  calculateSuggestedPrice,
  calculateVariantCost,
} from '@/lib/pricing';

interface MaterialOpt {
  id: string;
  code: string;
  name: string;
  category: string;
  stock_unit: string;
  material_costs?: { avg_cost: number } | null;
}

interface RecipeItem {
  id?: string;
  material_id: string;
  quantity: number;
  item_role: 'material' | 'packaging';
  materials?: MaterialOpt | null;
}

interface VariantRow {
  id: string;
  product_id: string;
  sku: string;
  size_label: string;
  wrist_size_cm: number | null;
  selling_price: number;
  product_variant_costs?: {
    labor_minutes: number;
    wastage_rate_override: number | null;
    target_margin: number;
  } | null;
  variant_recipe_items?: RecipeItem[];
}

interface ProductRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  product_variants?: VariantRow[];
}

export function ProductsClient({
  isOwner,
  initialProducts,
  materials,
  settings,
}: {
  isOwner: boolean;
  initialProducts: ProductRow[];
  materials: MaterialOpt[];
  settings: {
    default_wastage_rate: number;
    hourly_labor_rate: number;
    min_margin_alert: number;
  };
}) {
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [pageErr, setPageErr] = useState<string | null>(null);

  // Modal tạo mẫu vòng + size ban đầu
  const [newProdOpen, setNewProdOpen] = useState(false);
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [newSizeSku, setNewSizeSku] = useState('');
  const [newSkuTouched, setNewSkuTouched] = useState(false);
  const [newSizeLabel, setNewSizeLabel] = useState('M (16cm)');
  const [newWristCm, setNewWristCm] = useState('16');
  const [newSellingPrice, setNewSellingPrice] = useState('0');
  const [newLaborMinutes, setNewLaborMinutes] = useState('20');
  const [newTargetMarginPct, setNewTargetMarginPct] = useState('55');
  const [newRecipeLines, setNewRecipeLines] = useState<
    { material_id: string; quantity: string; item_role: 'material' | 'packaging' }[]
  >([]);
  const [creatingProd, setCreatingProd] = useState(false);
  const [newProdErr, setNewProdErr] = useState<string | null>(null);

  // Modal thêm vật liệu nhanh cho mẫu vòng
  const [addMaterialProd, setAddMaterialProd] = useState<ProductRow | null>(null);
  const [targetVariantId, setTargetVariantId] = useState('');
  const [addMatLines, setAddMatLines] = useState<
    { material_id: string; quantity: string; item_role: 'material' | 'packaging' }[]
  >([]);
  const [addingMat, setAddingMat] = useState(false);
  const [addMatErr, setAddMatErr] = useState<string | null>(null);

  // Modal sửa / thêm Size & Công thức
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [variantId, setVariantId] = useState<string | undefined>(undefined);
  const [sku, setSku] = useState('');
  const [sizeLabel, setSizeLabel] = useState('M (16cm)');
  const [wristCm, setWristCm] = useState('16');
  const [sellingPrice, setSellingPrice] = useState('169000');
  const [laborMinutes, setLaborMinutes] = useState('20');
  const [wastageOverridePct, setWastageOverridePct] = useState('');
  const [targetMarginPct, setTargetMarginPct] = useState('60');
  const [recipeLines, setRecipeLines] = useState<
    { material_id: string; quantity: string; item_role: 'material' | 'packaging' }[]
  >([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function reloadProducts() {
    const res = await fetch('/api/products');
    if (res.ok) {
      const json = await res.json();
      setProducts(json.products ?? []);
    }
  }

  function openNewProductModal() {
    setProdCode('');
    setProdName('');
    setProdDesc('');
    setNewSizeSku('');
    setNewSkuTouched(false);
    setNewSizeLabel('M (16cm)');
    setNewWristCm('16');
    setNewSellingPrice('0');
    setNewLaborMinutes('20');
    setNewTargetMarginPct('55');
    setNewRecipeLines(
      materials[0]
        ? [{ material_id: materials[0].id, quantity: '1', item_role: 'material' }]
        : []
    );
    setNewProdErr(null);
    setNewProdOpen(true);
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setCreatingProd(true);
    setNewProdErr(null);
    try {
      const cleanCode = prodCode.trim().toUpperCase();
      const resolvedSku = (newSizeSku.trim() || `${cleanCode}-M`).toUpperCase();
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          name: prodName,
          description: prodDesc,
          initial_variant: {
            sku: resolvedSku,
            size_label: newSizeLabel,
            wrist_size_cm: newWristCm ? Number(newWristCm) : null,
            selling_price: Number(newSellingPrice || 0),
            labor_minutes: Number(newLaborMinutes || 0),
            target_margin: Number(newTargetMarginPct || 55) / 100,
            recipe_items: newRecipeLines
              .filter((r) => r.material_id && Number(r.quantity || 0) > 0)
              .map((r) => ({
                material_id: r.material_id,
                quantity: Number(r.quantity || 0),
                item_role: r.item_role,
              })),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNewProdErr(json.error || 'Không thể tạo mẫu vòng.');
        return;
      }
      setNewProdOpen(false);
      await reloadProducts();
    } finally {
      setCreatingProd(false);
    }
  }

  async function handleDeleteProduct(prod: ProductRow) {
    if (!window.confirm(`Xóa mẫu vòng "${prod.code} - ${prod.name}" và toàn bộ công thức liên quan?`)) {
      return;
    }
    setPageErr(null);
    const res = await fetch(`/api/products?id=${encodeURIComponent(prod.id)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) {
      setPageErr(json.error || 'Không thể xóa mẫu vòng.');
      return;
    }
    await reloadProducts();
  }

  async function handleDeleteVariant(prod: ProductRow, v: VariantRow) {
    if (!window.confirm(`Xóa size "${v.size_label}" (${v.sku}) của mẫu ${prod.code}?`)) {
      return;
    }
    setPageErr(null);
    const res = await fetch(`/api/products/variants?id=${encodeURIComponent(v.id)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) {
      setPageErr(json.error || 'Không thể xóa size.');
      return;
    }
    await reloadProducts();
  }

  function openAddMaterial(prod: ProductRow) {
    const variants = prod.product_variants ?? [];
    if (variants.length === 0) {
      openAddSize(prod);
      return;
    }
    setAddMaterialProd(prod);
    setTargetVariantId(variants[0].id);
    setAddMatLines(
      materials[0]
        ? [{ material_id: materials[0].id, quantity: '1', item_role: 'material' }]
        : []
    );
    setAddMatErr(null);
  }

  async function handleAddMaterials(e: React.FormEvent) {
    e.preventDefault();
    if (!targetVariantId) return;
    setAddingMat(true);
    setAddMatErr(null);
    try {
      const res = await fetch('/api/products/variants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variant_id: targetVariantId,
          items: addMatLines.map((r) => ({
            material_id: r.material_id,
            quantity: Number(r.quantity || 0),
            item_role: r.item_role,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAddMatErr(json.error || 'Không thể thêm vật liệu.');
        return;
      }
      setAddMaterialProd(null);
      await reloadProducts();
    } finally {
      setAddingMat(false);
    }
  }

  function openAddSize(prod: ProductRow) {
    const existingSkus = new Set(
      products.flatMap((p) => (p.product_variants ?? []).map((v) => v.sku.toUpperCase()))
    );
    const presets = [
      { suffix: 'M', label: 'M (16cm)', cm: '16' },
      { suffix: 'S', label: 'S (14cm)', cm: '14' },
      { suffix: 'L', label: 'L (18cm)', cm: '18' },
      { suffix: 'XL', label: 'XL (20cm)', cm: '20' },
    ];
    const nextPreset = presets.find(
      (preset) => !existingSkus.has(`${prod.code}-${preset.suffix}`.toUpperCase())
    );
    let defaultSku = nextPreset ? `${prod.code}-${nextPreset.suffix}` : '';
    if (!defaultSku) {
      let idx = (prod.product_variants?.length ?? 0) + 1;
      while (existingSkus.has(`${prod.code}-S${idx}`.toUpperCase())) {
        idx += 1;
      }
      defaultSku = `${prod.code}-S${idx}`;
    }

    setEditingProduct(prod);
    setVariantId(undefined);
    setSku(defaultSku);
    setSizeLabel(nextPreset ? nextPreset.label : '');
    setWristCm(nextPreset ? nextPreset.cm : '');
    setSellingPrice('0');
    setLaborMinutes('20');
    setWastageOverridePct('');
    setTargetMarginPct('55');
    setRecipeLines(
      materials[0]
        ? [{ material_id: materials[0].id, quantity: '1', item_role: 'material' }]
        : []
    );
    setErr(null);
  }

  function openEditVariant(prod: ProductRow, v: VariantRow) {
    setEditingProduct(prod);
    setVariantId(v.id);
    setSku(v.sku);
    setSizeLabel(v.size_label);
    setWristCm(v.wrist_size_cm ? String(v.wrist_size_cm) : '');
    setSellingPrice(String(v.selling_price));
    setLaborMinutes(String(v.product_variant_costs?.labor_minutes ?? 20));
    setWastageOverridePct(
      v.product_variant_costs?.wastage_rate_override !== null &&
        v.product_variant_costs?.wastage_rate_override !== undefined
        ? String(Number(v.product_variant_costs.wastage_rate_override) * 100)
        : ''
    );
    setTargetMarginPct(
      String(Number(v.product_variant_costs?.target_margin ?? 0.55) * 100)
    );
    // Tự động sort công thức theo Mã NL
    const sorted = [...(v.variant_recipe_items ?? [])].sort((a, b) =>
      (a.materials?.code ?? '').localeCompare(b.materials?.code ?? '')
    );
    setRecipeLines(
      sorted.map((r) => ({
        material_id: r.material_id,
        quantity: String(r.quantity),
        item_role: r.item_role,
      }))
    );
    setErr(null);
  }

  // Tính live giá vốn trong modal
  const liveCost = (() => {
    if (!isOwner) return null;
    const matLines = recipeLines
      .filter((r) => r.item_role === 'material')
      .map((r) => {
        const m = materials.find((x) => x.id === r.material_id);
        return {
          quantity: Number(r.quantity || 0),
          avgCost: Number(m?.material_costs?.avg_cost ?? 0),
        };
      });
    const pkgCost = recipeLines
      .filter((r) => r.item_role === 'packaging')
      .reduce((s, r) => {
        const m = materials.find((x) => x.id === r.material_id);
        return s + Number(r.quantity || 0) * Number(m?.material_costs?.avg_cost ?? 0);
      }, 0);

    const wastageRate =
      wastageOverridePct !== ''
        ? Number(wastageOverridePct) / 100
        : Number(settings.default_wastage_rate);

    return calculateVariantCost({
      materialLines: matLines,
      wastageRate: Math.min(0.99, Math.max(0, wastageRate)),
      packagingCost: pkgCost,
      laborMinutes: Number(laborMinutes || 0),
      hourlyLaborRate: Number(settings.hourly_labor_rate),
    });
  })();

  const liveSuggestedPrice =
    liveCost && Number(targetMarginPct) < 100
      ? calculateSuggestedPrice(liveCost.totalCost, Number(targetMarginPct || 0) / 100)
      : 0;

  async function handleSaveVariant(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    setErr(null);

    try {
      const res = await fetch('/api/products/variants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: variantId,
          product_id: editingProduct.id,
          sku,
          size_label: sizeLabel,
          wrist_size_cm: wristCm ? Number(wristCm) : null,
          selling_price: Number(sellingPrice || 0),
          labor_minutes: Number(laborMinutes || 0),
          wastage_rate_override:
            wastageOverridePct !== '' ? Number(wastageOverridePct) / 100 : null,
          target_margin: Number(targetMarginPct || 55) / 100,
          recipe_items: recipeLines.map((r) => ({
            material_id: r.material_id,
            quantity: Number(r.quantity || 0),
            item_role: r.item_role,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || 'Không thể lưu size.');
        return;
      }
      await reloadProducts();
      setEditingProduct(null);
    } finally {
      setSaving(false);
    }
  }

  function computeVariantSummary(v: VariantRow) {
    const items = v.variant_recipe_items ?? [];
    const matLines = items
      .filter((r) => r.item_role === 'material')
      .map((r) => ({
        quantity: Number(r.quantity),
        avgCost: Number(r.materials?.material_costs?.avg_cost ?? 0),
      }));
    const pkgCost = items
      .filter((r) => r.item_role === 'packaging')
      .reduce(
        (s, r) => s + Number(r.quantity) * Number(r.materials?.material_costs?.avg_cost ?? 0),
        0
      );
    const wastageRate =
      v.product_variant_costs?.wastage_rate_override !== null &&
      v.product_variant_costs?.wastage_rate_override !== undefined
        ? Number(v.product_variant_costs.wastage_rate_override)
        : Number(settings.default_wastage_rate);

    const cost = calculateVariantCost({
      materialLines: matLines,
      wastageRate,
      packagingCost: pkgCost,
      laborMinutes: Number(v.product_variant_costs?.labor_minutes ?? 0),
      hourlyLaborRate: Number(settings.hourly_labor_rate),
    });
    const { grossProfit, marginRatio } = calculateProfitAndMargin(
      Number(v.selling_price),
      cost.totalCost
    );
    const suggested = calculateSuggestedPrice(
      cost.totalCost,
      Number(v.product_variant_costs?.target_margin ?? 0.55)
    );
    return { cost, grossProfit, marginRatio, suggested };
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Sản phẩm & Công thức</h2>
          <p className="text-sm text-stone-500">
            Quản lý mẫu vòng theo từng size, định mức vật liệu (tự động sort Mã SP → Mã NL) và định giá bán.
          </p>
        </div>
        {isOwner && (
          <button
            onClick={openNewProductModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mẫu vòng</span>
          </button>
        )}
      </div>

      {pageErr && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{pageErr}</span>
          <button onClick={() => setPageErr(null)} className="p-1 hover:bg-red-100 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {products.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-stone-200 text-center text-sm text-stone-500">
          Chưa có mẫu vòng nào.
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-stone-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-mono font-bold text-[#1f4230]">{p.code}</span>
                  <h3 className="text-base font-bold text-stone-900">{p.name}</h3>
                </div>
                {isOwner && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openAddMaterial(p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold hover:bg-stone-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm vật liệu
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(p)}
                      title="Xóa mẫu vòng"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa
                    </button>
                  </div>
                )}
              </div>

              <div className="divide-y divide-stone-100">
                {(p.product_variants ?? []).map((v) => {
                  const sortedRecipes = [...(v.variant_recipe_items ?? [])].sort((a, b) =>
                    (a.materials?.code ?? '').localeCompare(b.materials?.code ?? '')
                  );
                  const summary = isOwner ? computeVariantSummary(v) : null;
                  const isLoss = summary ? summary.grossProfit < 0 : false;
                  const isLowMargin =
                    summary && summary.marginRatio !== null
                      ? summary.marginRatio < Number(settings.min_margin_alert)
                      : false;

                  return (
                    <div key={v.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-stone-100 font-mono text-xs font-semibold">
                            {v.sku}
                          </span>
                          <span className="text-sm font-bold text-stone-900">Size: {v.size_label}</span>
                          {isLoss && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
                              <AlertTriangle className="w-3 h-3" /> Đang lỗ
                            </span>
                          )}
                          {!isLoss && isLowMargin && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold">
                              <AlertTriangle className="w-3 h-3" /> Biên dưới ngưỡng
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-600">
                          Công thức:{' '}
                          {sortedRecipes.length === 0
                            ? 'Chưa thiết lập'
                            : sortedRecipes
                                .map(
                                  (r) =>
                                    `${r.materials?.code} (${formatNumberVN(r.quantity)} ${r.materials?.stock_unit}${
                                      r.item_role === 'packaging' ? ' - Bao bì' : ''
                                    })`
                                )
                                .join(', ')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        {isOwner && summary && (
                          <>
                            <div>
                              <span className="text-stone-500 block">Giá vốn</span>
                              <span className="font-bold text-stone-900">
                                {formatVnd(summary.cost.totalCost)}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-500 block">Đề xuất</span>
                              <span className="font-semibold text-stone-700">
                                {formatVnd(summary.suggested)}
                              </span>
                            </div>
                          </>
                        )}
                        <div>
                          <span className="text-stone-500 block">Giá bán</span>
                          <span className="font-bold text-[#1f4230]">
                            {formatVnd(v.selling_price)}
                          </span>
                        </div>
                        {isOwner && summary && (
                          <div>
                            <span className="text-stone-500 block">Lãi / Biên</span>
                            <span className={`font-bold ${isLoss ? 'text-red-600' : 'text-emerald-700'}`}>
                              {formatVnd(summary.grossProfit)} ({formatMarginPercent(summary.marginRatio)})
                            </span>
                          </div>
                        )}
                        {isOwner && (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openEditVariant(p, v)}
                              className="px-3 py-1.5 rounded-lg border border-stone-300 font-semibold hover:bg-stone-50 cursor-pointer"
                            >
                              Sửa công thức
                            </button>
                            <button
                              onClick={() => handleDeleteVariant(p, v)}
                              title="Xóa size / công thức"
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal tạo mẫu vòng + size ban đầu */}
      {newProdOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="font-bold text-stone-900">Thêm mẫu vòng mới</h3>
              <button onClick={() => setNewProdOpen(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProduct} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Mã SP *</label>
                  <input
                    required
                    value={prodCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProdCode(val);
                      if (!newSkuTouched) {
                        const clean = val.trim().toUpperCase();
                        setNewSizeSku(clean ? `${clean}-M` : '');
                      }
                    }}
                    placeholder="SP01"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Tên mẫu vòng *</label>
                  <input
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="Vòng Tinh Tú"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                />
              </div>

              <div className="pt-2 border-t border-stone-200 space-y-3">
                <span className="block text-xs font-bold uppercase text-stone-700">
                  Thông tin Size & Giá bán
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">SKU *</label>
                    <input
                      required
                      value={newSizeSku}
                      onChange={(e) => {
                        setNewSkuTouched(true);
                        setNewSizeSku(e.target.value);
                      }}
                      placeholder="SP01-M"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tên Size *</label>
                    <input
                      required
                      value={newSizeLabel}
                      onChange={(e) => setNewSizeLabel(e.target.value)}
                      placeholder="M (16cm)"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Cỡ tay (cm)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={newWristCm}
                      onChange={(e) => setNewWristCm(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Giá bán (đ)</label>
                    <input
                      type="number"
                      min="0"
                      value={newSellingPrice}
                      onChange={(e) => setNewSellingPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-semibold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Số phút làm</label>
                    <input
                      type="number"
                      min="0"
                      value={newLaborMinutes}
                      onChange={(e) => setNewLaborMinutes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Biên mong muốn (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={newTargetMarginPct}
                      onChange={(e) => setNewTargetMarginPct(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-stone-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-stone-700">
                    Định mức vật liệu & Bao bì
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      materials[0] &&
                      setNewRecipeLines((prev) => [
                        ...prev,
                        { material_id: materials[0].id, quantity: '1', item_role: 'material' },
                      ])
                    }
                    className="text-xs font-semibold text-[#1f4230] hover:underline cursor-pointer"
                  >
                    + Thêm dòng
                  </button>
                </div>

                {newRecipeLines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={line.material_id}
                      onChange={(e) =>
                        setNewRecipeLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, material_id: e.target.value } : x))
                        )
                      }
                      className="col-span-6 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} - {m.name} ({m.stock_unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0.0001"
                      step="0.0001"
                      value={line.quantity}
                      onChange={(e) =>
                        setNewRecipeLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                        )
                      }
                      className="col-span-2 px-2.5 py-2 rounded-lg border border-stone-300 text-xs"
                    />
                    <select
                      value={line.item_role}
                      onChange={(e) =>
                        setNewRecipeLines((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, item_role: e.target.value as 'material' | 'packaging' }
                              : x
                          )
                        )
                      }
                      className="col-span-3 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      <option value="material">Nguyên liệu</option>
                      <option value="packaging">Bao bì</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setNewRecipeLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {newProdErr && <p className="text-xs text-red-700 bg-red-50 p-2 rounded-lg">{newProdErr}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewProdOpen(false)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creatingProd}
                  className="px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {creatingProd ? 'Đang tạo...' : 'Tạo mẫu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal thêm vật liệu nhanh */}
      {addMaterialProd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="font-bold text-stone-900">
                {addMaterialProd.code} - {addMaterialProd.name} • Thêm vật liệu
              </h3>
              <button onClick={() => setAddMaterialProd(null)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddMaterials} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Áp dụng cho Size *</label>
                <select
                  value={targetVariantId}
                  onChange={(e) => setTargetVariantId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm bg-white"
                >
                  {(addMaterialProd.product_variants ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.sku} — {v.size_label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-stone-700">
                    Vật liệu & Bao bì thêm vào công thức
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      materials[0] &&
                      setAddMatLines((prev) => [
                        ...prev,
                        { material_id: materials[0].id, quantity: '1', item_role: 'material' },
                      ])
                    }
                    className="text-xs font-semibold text-[#1f4230] hover:underline cursor-pointer"
                  >
                    + Thêm dòng
                  </button>
                </div>

                {addMatLines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={line.material_id}
                      onChange={(e) =>
                        setAddMatLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, material_id: e.target.value } : x))
                        )
                      }
                      className="col-span-6 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} - {m.name} ({m.stock_unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0.0001"
                      step="0.0001"
                      value={line.quantity}
                      onChange={(e) =>
                        setAddMatLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                        )
                      }
                      className="col-span-2 px-2.5 py-2 rounded-lg border border-stone-300 text-xs"
                    />
                    <select
                      value={line.item_role}
                      onChange={(e) =>
                        setAddMatLines((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, item_role: e.target.value as 'material' | 'packaging' }
                              : x
                          )
                        )
                      }
                      className="col-span-3 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      <option value="material">Nguyên liệu</option>
                      <option value="packaging">Bao bì</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setAddMatLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {addMatErr && <p className="text-xs text-red-700 bg-red-50 p-2 rounded-lg">{addMatErr}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddMaterialProd(null)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={addingMat || addMatLines.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{addingMat ? 'Đang lưu...' : 'Thêm vật liệu'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal sửa Size & Công thức */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <h3 className="font-bold text-stone-900">
                {editingProduct.code} - {editingProduct.name} • Công thức & Giá bán
              </h3>
              <button onClick={() => setEditingProduct(null)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveVariant} className="p-5 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">SKU *</label>
                  <input
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tên Size *</label>
                  <input
                    required
                    value={sizeLabel}
                    onChange={(e) => setSizeLabel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Cỡ tay (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={wristCm}
                    onChange={(e) => setWristCm(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Giá bán (đ)</label>
                  <input
                    type="number"
                    min="0"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Số phút làm</label>
                  <input
                    type="number"
                    min="0"
                    value={laborMinutes}
                    onChange={(e) => setLaborMinutes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Hao hụt % (để trống = {Number(settings.default_wastage_rate) * 100}%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="99"
                    value={wastageOverridePct}
                    onChange={(e) => setWastageOverridePct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Biên mong muốn (%)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="99"
                    value={targetMarginPct}
                    onChange={(e) => setTargetMarginPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 text-sm"
                  />
                </div>
              </div>

              {/* Định mức nguyên liệu */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-stone-700">
                    Định mức vật liệu & Bao bì
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      materials[0] &&
                      setRecipeLines((prev) => [
                        ...prev,
                        { material_id: materials[0].id, quantity: '1', item_role: 'material' },
                      ])
                    }
                    className="text-xs font-semibold text-[#1f4230] hover:underline cursor-pointer"
                  >
                    + Thêm nguyên liệu
                  </button>
                </div>

                {recipeLines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={line.material_id}
                      onChange={(e) =>
                        setRecipeLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, material_id: e.target.value } : x))
                        )
                      }
                      className="col-span-6 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} - {m.name} ({m.stock_unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      value={line.quantity}
                      onChange={(e) =>
                        setRecipeLines((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                        )
                      }
                      className="col-span-2 px-2.5 py-2 rounded-lg border border-stone-300 text-xs"
                    />
                    <select
                      value={line.item_role}
                      onChange={(e) =>
                        setRecipeLines((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, item_role: e.target.value as 'material' | 'packaging' }
                              : x
                          )
                        )
                      }
                      className="col-span-3 px-2.5 py-2 rounded-lg border border-stone-300 text-xs bg-white"
                    >
                      <option value="material">Nguyên liệu</option>
                      <option value="packaging">Bao bì</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setRecipeLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {liveCost && (
                <div className="p-3.5 rounded-xl bg-emerald-950/5 border border-emerald-900/15 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <div>
                    <span className="text-stone-500 block">Vật liệu</span>
                    <span className="font-semibold">{formatVnd(liveCost.materialsCost)}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block">Hao hụt</span>
                    <span className="font-semibold">{formatVnd(liveCost.wastageCost)}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block">Bao bì + Công</span>
                    <span className="font-semibold">
                      {formatVnd(liveCost.packagingCost + liveCost.laborCost)}
                    </span>
                  </div>
                  <div>
                    <span className="text-stone-500 block">Tổng giá vốn</span>
                    <span className="font-bold text-stone-900">{formatVnd(liveCost.totalCost)}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block">Giá đề xuất</span>
                    <button
                      type="button"
                      onClick={() => setSellingPrice(String(liveSuggestedPrice))}
                      className="font-bold text-[#1f4230] underline cursor-pointer"
                      title="Bấm để áp dụng giá đề xuất"
                    >
                      {formatVnd(liveSuggestedPrice)}
                    </button>
                  </div>
                </div>
              )}

              {err && <p className="text-xs text-red-700 bg-red-50 p-2 rounded-lg">{err}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-lg border border-stone-300 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1f4230] text-white text-sm font-semibold hover:bg-[#173324] disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu công thức'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
