import { formatMXN } from "@tacoos/core";
import { useState } from "react";
import { useOrderStore } from "../../stores/orderStore";
import { CheckoutModal } from "./CheckoutModal";
import { DiscountModal } from "./DiscountModal";

export function CartPanel() {
  const order = useOrderStore((s) => s.order);
  const setItemQty = useOrderStore((s) => s.setItemQty);
  const removeItem = useOrderStore((s) => s.removeItem);
  const sendToKitchen = useOrderStore((s) => s.sendToKitchen);
  const loading = useOrderStore((s) => s.loading);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);

  const items = order?.items ?? [];
  const hasItems = items.length > 0;
  const hasUnsentItems = items.some((item) => !item.sentAt);

  return (
    <div className="pos-cart">
      <div className="pos-cart-header">
        <div className="pos-cart-folio">{order ? `Orden ${order.folio}` : "Nueva orden"}</div>
      </div>

      <div className="pos-cart-items">
        {!hasItems && <div className="pos-cart-empty">Toca un producto para agregarlo</div>}
        {items.map((item) => (
          <div key={item.id} className="pos-cart-item">
            <div>
              <div className="pos-cart-item-name">
                {item.nameSnapshot} {!item.sentAt && <span className="pos-cart-item-unsent">nuevo</span>}
              </div>
              {item.note && <div className="pos-cart-item-note">{item.note}</div>}
              <div className="pos-qty">
                <button className="pos-qty-btn" onClick={() => setItemQty(item.id, item.qty - 1)}>
                  −
                </button>
                <span className="pos-qty-value">{item.qty}</span>
                <button className="pos-qty-btn" onClick={() => setItemQty(item.id, item.qty + 1)}>
                  +
                </button>
                <button className="pos-qty-btn" onClick={() => removeItem(item.id)} title="Quitar">
                  ×
                </button>
              </div>
            </div>
            <div className="pos-cart-item-total">{formatMXN(item.lineTotalCents - item.discountCents)}</div>
          </div>
        ))}
      </div>

      <div className="pos-cart-footer">
        <div className="pos-totals-row">
          <span>Subtotal</span>
          <span>{formatMXN(order?.subtotalCents ?? 0)}</span>
        </div>
        {(order?.discountCents ?? 0) > 0 && (
          <div className="pos-totals-row">
            <span>Descuento</span>
            <span>−{formatMXN(order!.discountCents)}</span>
          </div>
        )}
        <div className="pos-totals-row total">
          <span>Total</span>
          <span>{formatMXN(order?.totalCents ?? 0)}</span>
        </div>
        <button
          className="pos-checkout-btn"
          disabled={!hasUnsentItems || loading}
          onClick={() => sendToKitchen()}
          style={{ background: "transparent", border: "1px solid var(--rule-strong)", color: "var(--ink-2)" }}
        >
          Enviar a cocina
        </button>
        <button
          className="pos-checkout-btn"
          disabled={!hasItems}
          onClick={() => setDiscountOpen(true)}
          style={{ background: "transparent", border: "1px solid var(--rule-strong)", color: "var(--ink-2)" }}
        >
          Descuento
        </button>
        <button className="pos-checkout-btn" disabled={!hasItems} onClick={() => setCheckoutOpen(true)}>
          Cobrar
        </button>
      </div>

      {checkoutOpen && order && <CheckoutModal totalCents={order.totalCents} onClose={() => setCheckoutOpen(false)} />}
      {discountOpen && order && <DiscountModal onClose={() => setDiscountOpen(false)} />}
    </div>
  );
}
