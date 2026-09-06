import { useState } from "react";
import type { DeliveryCreateInput } from "../../types/api";

export function DeliveryModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (input: DeliveryCreateInput) => Promise<void> }) {
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [addressReference, setAddressReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = phone.trim().length >= 7 && address.trim().length > 0;

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        phone: phone.trim(),
        address: address.trim(),
        addressReference: addressReference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } catch {
      setError("No se pudo crear el pedido a domicilio.");
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Nuevo pedido a domicilio</div>
        <input className="modal-input printer-input" placeholder="Teléfono de contacto" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
        <input className="modal-input printer-input" placeholder="Dirección" value={address} onChange={(e) => setAddress(e.target.value)} />
        <input
          className="modal-input printer-input"
          placeholder="Descripción del domicilio (ej. casa azul, portón negro)"
          value={addressReference}
          onChange={(e) => setAddressReference(e.target.value)}
        />
        <input className="modal-input printer-input" placeholder="Notas (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />

        {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

        <div className="modal-actions">
          <button className="modal-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="modal-btn-primary" disabled={!canSubmit || submitting} onClick={handleSubmit}>
            {submitting ? "Creando…" : "Empezar pedido"}
          </button>
        </div>
      </div>
    </div>
  );
}
