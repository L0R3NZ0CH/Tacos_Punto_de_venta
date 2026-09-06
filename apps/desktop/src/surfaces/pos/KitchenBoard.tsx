import { useEffect, useState } from "react";
import { useKitchenQueue, useUpdateKitchenItem } from "../../hooks/useKitchen";
import type { KitchenItemStatus, KitchenQueueOrder } from "../../types/api";

const STATUS_LABELS: Record<KitchenItemStatus, string> = {
  new: "Nueva",
  preparing: "Preparando",
  ready: "Lista",
  delivered: "Entregada",
};

const NEXT_STATUS: Partial<Record<KitchenItemStatus, KitchenItemStatus>> = {
  new: "preparing",
  preparing: "ready",
  ready: "delivered",
};

const FILTERS: { key: "all" | KitchenItemStatus; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "new", label: "Nuevas" },
  { key: "preparing", label: "Preparando" },
  { key: "ready", label: "Listas" },
];

function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function urgencyClass(ms: number): string {
  const minutes = ms / 60_000;
  if (minutes >= 10) return "kds-urgent";
  if (minutes >= 5) return "kds-warn";
  return "";
}

export function KitchenBoard() {
  const { data: orders, isLoading } = useKitchenQueue();
  const updateItem = useUpdateKitchenItem();
  const [filter, setFilter] = useState<"all" | KitchenItemStatus>("all");
  const now = useNow();

  const visibleOrders = (orders ?? [])
    .map((order) => ({ ...order, items: filter === "all" ? order.items : order.items.filter((i) => i.kitchenStatus === filter) }))
    .filter((order) => order.items.length > 0);

  return (
    <div>
      <div className="admin-tabs" style={{ marginBottom: 16 }}>
        {FILTERS.map((f) => (
          <button key={f.key} className={`admin-tab ${filter === f.key ? "active" : ""}`} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {isLoading && <div className="pos-cart-empty">Cargando cocina…</div>}
      {!isLoading && visibleOrders.length === 0 && <div className="pos-cart-empty">Sin partidas en cocina.</div>}

      <div className="kds-grid">
        {visibleOrders.map((order) => (
          <KdsCard key={order.orderId} order={order} now={now} onAdvance={(itemId, status) => updateItem.mutate({ itemId, status })} />
        ))}
      </div>
    </div>
  );
}

function KdsCard({
  order,
  now,
  onAdvance,
}: {
  order: KitchenQueueOrder;
  now: number;
  onAdvance: (itemId: string, status: KitchenItemStatus) => void;
}) {
  const oldestSentAt = Math.min(...order.items.map((i) => i.sentAt));
  const elapsed = now - oldestSentAt;

  return (
    <div className={`kds-card ${urgencyClass(elapsed)}`}>
      <div className="kds-card-header">
        <span>
          {order.folio} {order.contextLabel && `· ${order.contextLabel}`}
        </span>
        <span className="kds-timer">{formatElapsed(elapsed)}</span>
      </div>
      <div className="kds-items">
        {order.items.map((item) => {
          const next = NEXT_STATUS[item.kitchenStatus];
          return (
            <div key={item.id} className="kds-item">
              <div className="kds-item-name">
                {item.qty}x {item.nameSnapshot}
              </div>
              {item.note && <div className="kds-item-note">{item.note}</div>}
              <div className="kds-item-footer">
                <span className={`kds-badge kds-badge-${item.kitchenStatus}`}>{STATUS_LABELS[item.kitchenStatus]}</span>
                {next && (
                  <button className="modal-btn-secondary" onClick={() => onAdvance(item.id, next)}>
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
