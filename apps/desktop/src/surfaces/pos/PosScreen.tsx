import { formatMXN } from "@tacoos/core";
import { useEffect, useRef, useState } from "react";
import { useCategories, useProducts } from "../../hooks/useCatalog";
import { useAuthStore } from "../../stores/authStore";
import { useOrderStore } from "../../stores/orderStore";
import { CartPanel } from "./CartPanel";
import { CatalogModal } from "./CatalogModal";
import { DashboardModal } from "./DashboardModal";
import { KitchenBoard } from "./KitchenBoard";
import { PrintersModal } from "./PrintersModal";
import { TablesBoard } from "./TablesBoard";
import { UsersModal } from "./UsersModal";

type ViewMode = "sale" | "board" | "kitchen";

const contextKey = (context: ReturnType<typeof useOrderStore.getState>["context"]) =>
  context ? (context.kind === "table" ? `table:${context.id}` : "delivery") : null;

export function PosScreen() {
  const { data: categories } = useCategories();
  const { data: products } = useProducts();
  const addProduct = useOrderStore((s) => s.addProduct);
  const openTableOrder = useOrderStore((s) => s.openTableOrder);
  const openDeliveryOrder = useOrderStore((s) => s.openDeliveryOrder);
  const resumeOrder = useOrderStore((s) => s.resumeOrder);
  const context = useOrderStore((s) => s.context);
  const order = useOrderStore((s) => s.order);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("sale");
  const [printersOpen, setPrintersOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [usersOpen, setUsersOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const canManagePrinters = user?.permissions.includes("system.printers") ?? false;
  const canManageCatalog = user?.permissions.includes("products.manage") ?? false;
  const canManageUsers = user?.permissions.includes("users.manage") ?? false;
  const canViewReports = user?.permissions.includes("reports.view") ?? false;
  const canViewKitchen = user?.permissions.includes("kitchen.view") ?? false;

  useEffect(() => {
    if (!activeCategory && categories && categories.length > 0) {
      setActiveCategory(categories[0]!.id);
    }
  }, [categories, activeCategory]);

  // Al terminar (o cancelar) una venta de mesa o domicilio, regresa sola al tablero
  // en vez de dejar al cajero viendo una cuadrícula de productos sin contexto.
  const prevContextRef = useRef<string | null>(null);
  useEffect(() => {
    const key = contextKey(context);
    if (prevContextRef.current && !key) setViewMode("board");
    prevContextRef.current = key;
  }, [context]);

  const visibleProducts = (products ?? []).filter((p) => p.categoryId === activeCategory && p.available);

  const contextLabel = context ? (context.kind === "table" ? `Mesa ${context.name}` : "Domicilio") : null;

  return (
    <div className="pos">
      <div className="pos-tabs">
        <button className={`pos-tab ${viewMode === "board" ? "active" : ""}`} onClick={() => setViewMode(viewMode === "board" ? "sale" : "board")}>
          Mesas y domicilio
        </button>
        {canViewKitchen && (
          <button className={`pos-tab ${viewMode === "kitchen" ? "active" : ""}`} onClick={() => setViewMode(viewMode === "kitchen" ? "sale" : "kitchen")}>
            Cocina
          </button>
        )}
        {viewMode === "sale" &&
          (categories ?? []).map((cat) => (
            <button key={cat.id} className={`pos-tab ${activeCategory === cat.id ? "active" : ""}`} onClick={() => setActiveCategory(cat.id)}>
              {cat.name}
            </button>
          ))}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, paddingRight: 4 }}>
          <span style={{ fontSize: 13, color: "var(--ink-2)" }}>{user?.fullName}</span>
          {canViewReports && (
            <button
              onClick={() => setDashboardOpen(true)}
              style={{ background: "transparent", border: "1px solid var(--rule-strong)", borderRadius: 6, color: "var(--ink-2)", padding: "6px 12px", cursor: "pointer", fontSize: 13 }}
            >
              Panel
            </button>
          )}
          {canManageUsers && (
            <button
              onClick={() => setUsersOpen(true)}
              style={{ background: "transparent", border: "1px solid var(--rule-strong)", borderRadius: 6, color: "var(--ink-2)", padding: "6px 12px", cursor: "pointer", fontSize: 13 }}
            >
              Usuarios
            </button>
          )}
          {canManageCatalog && (
            <button
              onClick={() => setCatalogOpen(true)}
              style={{ background: "transparent", border: "1px solid var(--rule-strong)", borderRadius: 6, color: "var(--ink-2)", padding: "6px 12px", cursor: "pointer", fontSize: 13 }}
            >
              Catálogo
            </button>
          )}
          {canManagePrinters && (
            <button
              onClick={() => setPrintersOpen(true)}
              style={{ background: "transparent", border: "1px solid var(--rule-strong)", borderRadius: 6, color: "var(--ink-2)", padding: "6px 12px", cursor: "pointer", fontSize: 13 }}
            >
              Impresoras
            </button>
          )}
          <button
            onClick={() => logout()}
            style={{ background: "transparent", border: "1px solid var(--rule-strong)", borderRadius: 6, color: "var(--ink-2)", padding: "6px 12px", cursor: "pointer", fontSize: 13 }}
          >
            Salir
          </button>
        </div>
      </div>

      {viewMode === "board" && (
        <TablesBoard
          onSelectTable={async (table) => {
            await openTableOrder(table);
            setViewMode("sale");
          }}
          onStartDelivery={async (input) => {
            await openDeliveryOrder(input);
            setViewMode("sale");
          }}
          onResumeDelivery={async (orderId) => {
            await resumeOrder(orderId, { kind: "delivery" });
            setViewMode("sale");
          }}
        />
      )}

      {viewMode === "kitchen" && (
        <div className="pos-tables-board">
          <KitchenBoard />
        </div>
      )}

      {viewMode === "sale" && (
        <>
          <div className="pos-sale-column">
            {contextLabel && (
              <div className="pos-context-banner">
                <span>{contextLabel}</span>
                {order && <span>{formatMXN(order.totalCents)}</span>}
                <button className="pos-context-back" onClick={() => setViewMode("board")}>
                  ‹ Mesas y domicilio
                </button>
              </div>
            )}
            <div className="pos-grid">
              {visibleProducts.map((product) => (
                <button key={product.id} className="pos-product" onClick={() => addProduct(product.id)}>
                  <span className="pos-product-name">{product.name}</span>
                  <span className="pos-product-price">{formatMXN(product.priceCents)}</span>
                </button>
              ))}
            </div>
          </div>
          <CartPanel />
        </>
      )}

      {printersOpen && <PrintersModal onClose={() => setPrintersOpen(false)} />}
      {catalogOpen && <CatalogModal onClose={() => setCatalogOpen(false)} />}
      {usersOpen && <UsersModal onClose={() => setUsersOpen(false)} />}
      {dashboardOpen && <DashboardModal onClose={() => setDashboardOpen(false)} />}
    </div>
  );
}
