import { formatMXN } from "@tacoos/core";
import { useState } from "react";
import {
  useAdminCategories,
  useAdminProducts,
  useCreateCategory,
  useCreateProduct,
  useUpdateCategory,
  useUpdateProduct,
} from "../../hooks/useCatalog";
import type { Category, CategoryInput, Product, ProductInput } from "../../types/api";

type Tab = "categories" | "products";

const EMPTY_CATEGORY: CategoryInput = { name: "", color: "", sortOrder: 0 };
const EMPTY_PRODUCT: ProductInput = { categoryId: "", name: "", description: "", priceCents: 0, costCents: 0, available: true, sortOrder: 0 };

function centsToPesosText(cents: number): string {
  return (cents / 100).toFixed(2);
}

function pesosTextToCents(text: string): number {
  const value = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}

export function CatalogModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("categories");

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="printers-modal" onClick={(e) => e.stopPropagation()}>
        <div className="printers-modal-header">
          <div className="modal-title">Catálogo</div>
          <button className="modal-btn-secondary" style={{ flex: "0 0 auto", padding: "8px 16px" }} onClick={onClose}>
            Cerrar
          </button>
        </div>

        <div className="admin-tabs">
          <button className={`admin-tab ${tab === "categories" ? "active" : ""}`} onClick={() => setTab("categories")}>
            Categorías
          </button>
          <button className={`admin-tab ${tab === "products" ? "active" : ""}`} onClick={() => setTab("products")}>
            Productos
          </button>
        </div>

        <div className="printers-modal-body" style={{ gridTemplateColumns: "1fr" }}>
          {tab === "categories" ? <CategoriesTab /> : <ProductsTab />}
        </div>
      </div>
    </div>
  );
}

function CategoriesTab() {
  const { data: categories, isLoading } = useAdminCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryInput>(EMPTY_CATEGORY);
  const [error, setError] = useState<string | null>(null);

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_CATEGORY);
    setError(null);
  }

  function startEdit(category: Category) {
    setEditingId(category.id);
    setForm({ name: category.name, color: category.color ?? "", sortOrder: category.sortOrder, active: category.active });
    setError(null);
  }

  async function handleSave() {
    setError(null);
    try {
      const payload = { ...form, color: form.color || undefined };
      if (editingId) {
        await updateCategory.mutateAsync({ id: editingId, input: payload });
      } else {
        const { active: _active, ...createPayload } = payload;
        await createCategory.mutateAsync(createPayload);
      }
      startCreate();
    } catch {
      setError("No se pudo guardar la categoría.");
    }
  }

  const saving = createCategory.isPending || updateCategory.isPending;

  return (
    <div className="admin-column">
      <div className="admin-list">
        {isLoading && <div className="pos-cart-empty">Cargando…</div>}
        {!isLoading && (categories ?? []).length === 0 && <div className="pos-cart-empty">Sin categorías todavía.</div>}
        {(categories ?? []).map((category) => (
          <div key={category.id} className="admin-row">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: category.color ?? "var(--rule-strong)", display: "inline-block" }} />
              <div>
                <div className="printer-row-name">
                  {category.name} {!category.active && <span className="admin-badge-inactive">inactiva</span>}
                </div>
                <div className="printer-row-meta">Orden {category.sortOrder}</div>
              </div>
            </div>
            <div className="printer-row-actions">
              <button className="modal-btn-secondary" onClick={() => startEdit(category)}>
                Editar
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="printer-form">
        <div className="printer-form-title">{editingId ? "Editar categoría" : "Nueva categoría"}</div>
        <label className="printer-field">
          Nombre
          <input className="modal-input printer-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <div className="printer-field-row">
          <label className="printer-field">
            Color
            <input
              className="modal-input printer-input"
              placeholder="#E85D3B"
              value={form.color ?? ""}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
            />
          </label>
          <label className="printer-field">
            Orden
            <input
              className="modal-input printer-input"
              type="number"
              value={form.sortOrder ?? 0}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
            />
          </label>
        </div>
        {editingId && (
          <div className="printer-checkboxes">
            <label>
              <input type="checkbox" checked={form.active ?? true} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Activa (visible en
              la venta)
            </label>
          </div>
        )}

        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

        <div className="modal-actions">
          {editingId && (
            <button className="modal-btn-secondary" onClick={startCreate}>
              Cancelar edición
            </button>
          )}
          <button className="modal-btn-primary" disabled={!form.name || saving} onClick={handleSave}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Agregar categoría"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductsTab() {
  const { data: products, isLoading } = useAdminProducts();
  const { data: categories } = useAdminCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [originalPriceCents, setOriginalPriceCents] = useState(0);
  const [form, setForm] = useState<ProductInput>(EMPTY_PRODUCT);
  const [priceText, setPriceText] = useState("0.00");
  const [costText, setCostText] = useState("0.00");
  const [error, setError] = useState<string | null>(null);

  function categoryName(categoryId: string): string {
    return (categories ?? []).find((c) => c.id === categoryId)?.name ?? "—";
  }

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_PRODUCT);
    setPriceText("0.00");
    setCostText("0.00");
    setOriginalPriceCents(0);
    setError(null);
  }

  function startEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      categoryId: product.categoryId,
      name: product.name,
      description: product.description ?? "",
      priceCents: product.priceCents,
      costCents: product.costCents,
      available: product.available,
      active: product.active,
      sortOrder: product.sortOrder,
    });
    setPriceText(centsToPesosText(product.priceCents));
    setCostText(centsToPesosText(product.costCents));
    setOriginalPriceCents(product.priceCents);
    setError(null);
  }

  const priceCents = pesosTextToCents(priceText);
  const priceChanged = editingId !== null && priceCents !== originalPriceCents;
  const canSubmit = form.name.trim().length > 0 && form.categoryId && (!priceChanged || (form.priceChangeReason ?? "").trim().length > 0);

  async function handleSave() {
    setError(null);
    try {
      const payload: ProductInput = { ...form, priceCents, costCents: pesosTextToCents(costText) };
      if (editingId) {
        await updateProduct.mutateAsync({ id: editingId, input: payload });
      } else {
        const { active: _active, priceChangeReason: _reason, ...createPayload } = payload;
        await createProduct.mutateAsync(createPayload);
      }
      startCreate();
    } catch {
      setError("No se pudo guardar el producto. Revisa los datos.");
    }
  }

  const saving = createProduct.isPending || updateProduct.isPending;

  return (
    <div className="admin-column">
      <div className="admin-list">
        {isLoading && <div className="pos-cart-empty">Cargando…</div>}
        {!isLoading && (products ?? []).length === 0 && <div className="pos-cart-empty">Sin productos todavía.</div>}
        {(products ?? []).map((product) => (
          <div key={product.id} className="admin-row">
            <div>
              <div className="printer-row-name">
                {product.name} {!product.active && <span className="admin-badge-inactive">inactivo</span>}
                {product.active && !product.available && <span className="admin-badge-inactive">agotado</span>}
              </div>
              <div className="printer-row-meta">
                {categoryName(product.categoryId)} · {formatMXN(product.priceCents)}
              </div>
            </div>
            <div className="printer-row-actions">
              <button className="modal-btn-secondary" onClick={() => startEdit(product)}>
                Editar
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="printer-form">
        <div className="printer-form-title">{editingId ? "Editar producto" : "Nuevo producto"}</div>
        <label className="printer-field">
          Nombre
          <input className="modal-input printer-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="printer-field">
          Categoría
          <select className="modal-input printer-input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="" disabled>
              Selecciona una categoría
            </option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {!c.active ? " (inactiva)" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="printer-field-row">
          <label className="printer-field">
            Precio (MXN, IVA incluido)
            <input className="modal-input printer-input" inputMode="decimal" value={priceText} onChange={(e) => setPriceText(e.target.value)} />
          </label>
          <label className="printer-field">
            Costo (MXN)
            <input className="modal-input printer-input" inputMode="decimal" value={costText} onChange={(e) => setCostText(e.target.value)} />
          </label>
        </div>

        {priceChanged && (
          <label className="printer-field">
            Motivo del cambio de precio (obligatorio)
            <input
              className="modal-input printer-input"
              value={form.priceChangeReason ?? ""}
              onChange={(e) => setForm({ ...form, priceChangeReason: e.target.value })}
            />
          </label>
        )}

        <div className="printer-checkboxes">
          <label>
            <input type="checkbox" checked={form.available ?? true} onChange={(e) => setForm({ ...form, available: e.target.checked })} /> Disponible
            ahora mismo
          </label>
          {editingId && (
            <label>
              <input type="checkbox" checked={form.active ?? true} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Activo (existe en
              el catálogo)
            </label>
          )}
        </div>

        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

        <div className="modal-actions">
          {editingId && (
            <button className="modal-btn-secondary" onClick={startCreate}>
              Cancelar edición
            </button>
          )}
          <button className="modal-btn-primary" disabled={!canSubmit || saving} onClick={handleSave}>
            {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Agregar producto"}
          </button>
        </div>
      </div>
    </div>
  );
}
