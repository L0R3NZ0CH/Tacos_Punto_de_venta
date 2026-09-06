import { formatMXN } from "@tacoos/core";
import { useState } from "react";
import { useActiveDeliveries, useUpdateDelivery, useUserDirectory } from "../../hooks/useDeliveries";
import type { ActiveDelivery, DeliveryStatus } from "../../types/api";

const STATUS_LABELS: Record<DeliveryStatus, string> = {
  recibido: "Recibido",
  preparando: "Preparando",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

const NEXT_STATUS: Partial<Record<DeliveryStatus, DeliveryStatus>> = {
  recibido: "preparando",
  preparando: "en_camino",
  en_camino: "entregado",
};

export function DeliveryBoard({
  onSelectDelivery,
  onNewDelivery,
}: {
  onSelectDelivery: (orderId: string) => void;
  onNewDelivery: () => void;
}) {
  const { data: deliveries, isLoading } = useActiveDeliveries();
  const { data: riders } = useUserDirectory();
  const updateDelivery = useUpdateDelivery();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function advance(order: ActiveDelivery) {
    const next = NEXT_STATUS[order.delivery.status];
    if (!next) return;
    setBusyId(order.id);
    try {
      await updateDelivery.mutateAsync({ orderId: order.id, input: { status: next } });
    } finally {
      setBusyId(null);
    }
  }

  async function assignRider(order: ActiveDelivery, deliveredBy: string) {
    setBusyId(order.id);
    try {
      await updateDelivery.mutateAsync({ orderId: order.id, input: { deliveredBy } });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <button className="modal-btn-primary" style={{ flex: "0 0 auto", padding: "10px 18px" }} onClick={onNewDelivery}>
          Nuevo pedido a domicilio
        </button>
      </div>

      {isLoading && <div className="pos-cart-empty">Cargando pedidos…</div>}
      {!isLoading && (deliveries ?? []).length === 0 && <div className="pos-cart-empty">Sin pedidos a domicilio activos.</div>}

      <div className="admin-list">
        {(deliveries ?? []).map((order) => {
          const next = NEXT_STATUS[order.delivery.status];
          const rider = (riders ?? []).find((r) => r.id === order.delivery.deliveredBy);
          return (
            <div key={order.id} className="admin-row delivery-row">
              <div style={{ flex: 1, cursor: "pointer" }} onClick={() => onSelectDelivery(order.id)}>
                <div className="printer-row-name">
                  {order.folio} · {formatMXN(order.totalCents)} <span className="admin-badge-inactive">{STATUS_LABELS[order.delivery.status]}</span>
                </div>
                <div className="printer-row-meta">{order.delivery.phone} — {order.delivery.address}</div>
                {order.delivery.addressReference && <div className="printer-row-meta">{order.delivery.addressReference}</div>}
              </div>
              <div className="printer-row-actions" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                <select
                  className="modal-input printer-input"
                  value={order.delivery.deliveredBy ?? ""}
                  onChange={(e) => assignRider(order, e.target.value)}
                  disabled={busyId === order.id}
                >
                  <option value="" disabled>
                    Repartidor
                  </option>
                  {(riders ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fullName}
                    </option>
                  ))}
                </select>
                {rider && <div className="printer-row-meta">Asignado: {rider.fullName}</div>}
                {next && (
                  <button className="modal-btn-secondary" onClick={() => advance(order)} disabled={busyId === order.id}>
                    Marcar {STATUS_LABELS[next].toLowerCase()}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
