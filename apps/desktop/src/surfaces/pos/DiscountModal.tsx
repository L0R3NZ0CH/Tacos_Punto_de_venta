import { useState } from "react";
import { apiFetch, ApiError } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { useOrderStore } from "../../stores/orderStore";

type Kind = "percentage" | "fixed";

interface AuthorizeResponse {
  authorizationToken: string;
  supervisorName: string;
}

export function DiscountModal({ onClose }: { onClose: () => void }) {
  const user = useAuthStore((s) => s.user);
  const applyDiscount = useOrderStore((s) => s.applyDiscount);
  const loading = useOrderStore((s) => s.loading);
  const canApplyDirectly = user?.permissions.includes("sales.discount") ?? false;

  const [kind, setKind] = useState<Kind>("percentage");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [supervisorUser, setSupervisorUser] = useState("");
  const [supervisorPass, setSupervisorPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const numericValue = Number.parseFloat(value.replace(",", "."));
  const canSubmit = Number.isFinite(numericValue) && numericValue > 0 && reason.trim().length > 0 && (canApplyDirectly || (supervisorUser.trim() && supervisorPass));

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      let authorizationToken: string | undefined;
      if (!canApplyDirectly) {
        try {
          const auth = await apiFetch<AuthorizeResponse>("/auth/authorize", {
            method: "POST",
            body: JSON.stringify({ permissionKey: "sales.discount", username: supervisorUser.trim(), password: supervisorPass }),
          });
          authorizationToken = auth.authorizationToken;
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "No se pudo validar al supervisor.");
          return;
        }
      }

      await applyDiscount({ kind, value: numericValue, reason: reason.trim(), authorizationToken });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo aplicar el descuento.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Aplicar descuento</div>

        <div className="method-row">
          <button className={`method-btn ${kind === "percentage" ? "active" : ""}`} onClick={() => setKind("percentage")}>
            Porcentaje
          </button>
          <button className={`method-btn ${kind === "fixed" ? "active" : ""}`} onClick={() => setKind("fixed")}>
            Monto fijo
          </button>
        </div>

        <input
          className="modal-input"
          placeholder={kind === "percentage" ? "% de descuento" : "Monto en pesos"}
          inputMode="decimal"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <input className="modal-input printer-input" placeholder="Motivo (obligatorio)" value={reason} onChange={(e) => setReason(e.target.value)} />

        {!canApplyDirectly && (
          <>
            <div style={{ fontSize: 13, color: "var(--ink-2)" }}>
              No tienes permiso para aplicar descuentos. Pide a un supervisor que autorice con su usuario y contraseña.
            </div>
            <input
              className="modal-input printer-input"
              placeholder="Usuario del supervisor"
              value={supervisorUser}
              onChange={(e) => setSupervisorUser(e.target.value)}
            />
            <input
              className="modal-input printer-input"
              placeholder="Contraseña del supervisor"
              type="password"
              value={supervisorPass}
              onChange={(e) => setSupervisorPass(e.target.value)}
            />
          </>
        )}

        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

        <div className="modal-actions">
          <button className="modal-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="modal-btn-primary" disabled={!canSubmit || submitting || loading} onClick={handleSubmit}>
            {submitting ? "Aplicando…" : "Aplicar descuento"}
          </button>
        </div>
      </div>
    </div>
  );
}
