import { formatMXN } from "@tacoos/core";
import { useState } from "react";
import { useOrderStore } from "../../stores/orderStore";
import { CheckoutModal } from "./CheckoutModal";

export function CartPanel() {
  const order = useOrderStore((s) => s.order);
  const setItemQty = useOrderStore((s) => s.setItemQty);
  const removeItem = useOrderStore((s) => s.removeItem);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const items = order?.items ?? [];
  const hasItems = items.length > 0;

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
              <div className="pos-cart-item-name">{item.nameSnapshot}</div>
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
        <button className="pos-checkout-btn" disabled={!hasItems} onClick={() => setCheckoutOpen(true)}>
          Cobrar
        </button>
      </div>

      {checkoutOpen && order && <CheckoutModal totalCents={order.totalCents} onClose={() => setCheckoutOpen(false)} />}
    </div>
  );
}
