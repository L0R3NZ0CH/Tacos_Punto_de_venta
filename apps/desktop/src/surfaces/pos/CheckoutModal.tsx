import { formatMXN } from "@tacoos/core";
import { useMemo, useState } from "react";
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

  const tenderedCents = useMemo(() => {
    const value = Number.parseFloat(tenderedText.replace(",", "."));
    return Number.isFinite(value) ? Math.round(value * 100) : 0;
  }, [tenderedText]);

  const changeCents = method === "cash" ? tenderedCents - totalCents : 0;
  const canConfirm = method !== "cash" || tenderedCents >= totalCents;

  async function handleConfirm() {
    setError(null);
    try {
      await pay([
        {
          method,
          amountCents: totalCents,
          tenderedCents: method === "cash" ? tenderedCents : undefined,
        },
      ]);
      useOrderStore.getState().reset();
      onClose();
    } catch {
      setError("No se pudo registrar el cobro. Intenta de nuevo.");
    }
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
