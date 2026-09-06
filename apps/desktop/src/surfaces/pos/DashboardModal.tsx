import { formatMXN } from "@tacoos/core";
import { useDashboardSummary } from "../../hooks/useDashboard";

export function DashboardModal({ onClose }: { onClose: () => void }) {
  const { data: summary, isLoading } = useDashboardSummary(true);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="printers-modal" style={{ width: "min(720px, 92vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="printers-modal-header">
          <div className="modal-title">Panel del día</div>
          <button className="modal-btn-secondary" style={{ flex: "0 0 auto", padding: "8px 16px" }} onClick={onClose}>
            Cerrar
          </button>
        </div>

        {isLoading && <div className="pos-cart-empty">Cargando…</div>}

        {summary && (
          <>
            <div style={{ fontSize: 13, color: "var(--ink-2)" }}>Día de negocio (corte de sucursal): {summary.businessDay}</div>
            <div className="dashboard-grid">
              <div className="dashboard-card">
                <div className="dashboard-card-label">Ventas del día</div>
                <div className="dashboard-card-value">{formatMXN(summary.salesCents)}</div>
              </div>
              <div className="dashboard-card">
                <div className="dashboard-card-label">Órdenes</div>
                <div className="dashboard-card-value">{summary.orderCount}</div>
              </div>
              <div className="dashboard-card">
                <div className="dashboard-card-label">Ticket promedio</div>
                <div className="dashboard-card-value">{formatMXN(summary.averageTicketCents)}</div>
              </div>
              <div className="dashboard-card">
                <div className="dashboard-card-label">Más vendido</div>
                <div className="dashboard-card-value dashboard-card-value-text">
                  {summary.topProduct ? `${summary.topProduct.name} · ${summary.topProduct.qty}` : "Sin ventas todavía"}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
