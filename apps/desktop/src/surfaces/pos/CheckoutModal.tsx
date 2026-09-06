import { formatMXN } from "@tacoos/core";
import { useMemo, useState } from "react";
import { apiFetch } from "../../lib/api";
import { useOrderStore } from "../../stores/orderStore";

type Method = "cash" | "card" | "other";

const METHOD_LABELS: Record<Method, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  other: "Otro",
};

export function CheckoutModal({ totalCents, onClose }: { totalCents: number; onClose: () => void }) {
  const pay = useOrderStore((s) => s.pay);
  const loading = useOrderStore((s) => s.loading);
  const [method, setMethod] = useState<Method>("cash");
  const [tenderedText, setTenderedText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [paidOrderId, setPaidOrderId] = useState<string | null>(null);
  const [printStatus, setPrintStatus] = useState<string | null>(null);
  const [reprinting, setReprinting] = useState(false);

  const tenderedCents = useMemo(() => {
    const value = Number.parseFloat(tenderedText.replace(",", "."));
    return Number.isFinite(value) ? Math.round(value * 100) : 0;
  }, [tenderedText]);

  const changeCents = method === "cash" ? tenderedCents - totalCents : 0;
  const canConfirm = method !== "cash" || tenderedCents >= totalCents;

  async function handleConfirm() {
    setError(null);
    try {
      const orderIdBeforePay = useOrderStore.getState().order?.id;
      await pay([
        {
          method,
          amountCents: totalCents,
          tenderedCents: method === "cash" ? tenderedCents : undefined,
        },
      ]);
      if (orderIdBeforePay) setPaidOrderId(orderIdBeforePay);
    } catch {
      setError("No se pudo registrar el cobro. Intenta de nuevo.");
    }
  }

  async function handleReprint() {
    if (!paidOrderId) return;
    setReprinting(true);
    setPrintStatus(null);
    try {
      await apiFetch(`/orders/${paidOrderId}/print`, { method: "POST" });
      setPrintStatus("Ticket enviado a la impresora.");
    } catch (err) {
      setPrintStatus(err instanceof Error ? err.message : "No se pudo imprimir el ticket.");
    } finally {
      setReprinting(false);
    }
  }

  function handleDone() {
    useOrderStore.getState().reset();
    onClose();
  }

  if (paidOrderId) {
    return (
      <div className="modal-backdrop" onClick={handleDone}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-title">Cobro registrado</div>
          <div className="modal-total">{formatMXN(totalCents)}</div>
          {method === "cash" && changeCents > 0 && (
            <div className="modal-change">
              <span>Cambio</span>
              <span className="value">{formatMXN(changeCents)}</span>
            </div>
          )}
          <div style={{ fontSize: 13, color: "var(--ink-2)", textAlign: "center" }}>
            El ticket se envió a la impresora predeterminada, si hay una configurada.
          </div>
          {printStatus && <div style={{ fontSize: 13, color: "var(--accent)", textAlign: "center" }}>{printStatus}</div>}
          <div className="modal-actions">
            <button className="modal-btn-secondary" onClick={handleReprint} disabled={reprinting}>
              {reprinting ? "Imprimiendo…" : "Reimprimir ticket"}
            </button>
            <button className="modal-btn-primary" onClick={handleDone}>
              Nueva venta
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Cobrar</div>
        <div className="modal-total">{formatMXN(totalCents)}</div>

        <div className="method-row">
          {(Object.keys(METHOD_LABELS) as Method[]).map((m) => (
            <button key={m} className={`method-btn ${method === m ? "active" : ""}`} onClick={() => setMethod(m)}>
              {METHOD_LABELS[m]}
            </button>
          ))}
        </div>

        {method === "cash" && (
          <>
            <input
              className="modal-input"
              placeholder="Recibido"
              inputMode="decimal"
              autoFocus
              value={tenderedText}
              onChange={(e) => setTenderedText(e.target.value)}
            />
            <div className="modal-change">
              <span>Cambio</span>
              <span className="value">{formatMXN(Math.max(0, changeCents))}</span>
            </div>
          </>
        )}

        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

        <div className="modal-actions">
          <button className="modal-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="modal-btn-primary" disabled={!canConfirm || loading} onClick={handleConfirm}>
            {loading ? "Cobrando…" : "Confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}
