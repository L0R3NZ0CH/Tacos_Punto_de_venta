import { useState } from "react";
import { useCreatePrinter, useDeletePrinter, usePrinterPreview, usePrinters, useTestPrinter, useUpdatePrinter } from "../../hooks/usePrinters";
import type { Printer, PrinterDriver, PrinterInput, PrinterPaperWidth, PrinterRole } from "../../types/api";

const DRIVER_LABELS: Record<PrinterDriver, string> = {
  network: "Red (IP:puerto)",
  windows_raw: "Windows (cola RAW)",
  serial: "Serie (COM) — pendiente",
  pdf: "Solo vista previa",
};

const DRIVER_TARGET_HINT: Record<PrinterDriver, string> = {
  network: "192.168.1.50:9100",
  windows_raw: "Nombre exacto en Windows, ej. EPSON TM-T20",
  serial: "COM3",
  pdf: "(sin destino físico)",
};

const ROLE_LABELS: Record<PrinterRole, string> = {
  ticket: "Ticket de venta",
  kitchen: "Comanda de cocina",
  cash_cut: "Corte de caja",
};

const EMPTY_FORM: PrinterInput = {
  name: "",
  driver: "windows_raw",
  target: "",
  paperWidth: "mm80",
  role: "ticket",
  cut: true,
  drawerPulse: false,
  isDefault: false,
};

export function PrintersModal({ onClose }: { onClose: () => void }) {
  const { data: printers, isLoading } = usePrinters();
  const createPrinter = useCreatePrinter();
  const updatePrinter = useUpdatePrinter();
  const deletePrinter = useDeletePrinter();
  const testPrinter = useTestPrinter();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PrinterInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, string>>({});

  const preview = usePrinterPreview(form.paperWidth);

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
  }

  function startEdit(printer: Printer) {
    setEditingId(printer.id);
    setForm({
      name: printer.name,
      driver: printer.driver,
      target: printer.target,
      paperWidth: printer.paperWidth,
      role: printer.role,
      cut: printer.cut,
      drawerPulse: printer.drawerPulse,
      isDefault: printer.isDefault,
    });
    setError(null);
  }

  async function handleSave() {
    setError(null);
    try {
      if (editingId) {
        await updatePrinter.mutateAsync({ id: editingId, input: form });
      } else {
        await createPrinter.mutateAsync(form);
      }
      startCreate();
    } catch {
      setError("No se pudo guardar la impresora. Revisa los datos.");
    }
  }

  async function handleDelete(id: string) {
    await deletePrinter.mutateAsync(id);
    if (editingId === id) startCreate();
  }

  async function handleTest(id: string) {
    setTestResult((prev) => ({ ...prev, [id]: "Probando…" }));
    try {
      const result = await testPrinter.mutateAsync(id);
      setTestResult((prev) => ({ ...prev, [id]: result.printed ? "Página de prueba enviada." : `Error: ${result.error}` }));
    } catch {
      setTestResult((prev) => ({ ...prev, [id]: "No se pudo probar la impresora." }));
    }
  }

  const saving = createPrinter.isPending || updatePrinter.isPending;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="printers-modal" onClick={(e) => e.stopPropagation()}>
        <div className="printers-modal-header">
          <div className="modal-title">Impresoras</div>
          <button className="modal-btn-secondary" style={{ flex: "0 0 auto", padding: "8px 16px" }} onClick={onClose}>
            Cerrar
          </button>
        </div>

        <div className="printers-modal-body">
          <div className="printers-column">
            <div className="printers-list">
              {isLoading && <div className="pos-cart-empty">Cargando…</div>}
              {!isLoading && (printers ?? []).length === 0 && <div className="pos-cart-empty">Sin impresoras configuradas todavía.</div>}
              {(printers ?? []).map((printer) => (
                <div key={printer.id} className="printer-row">
                  <div>
                    <div className="printer-row-name">
                      {printer.name} {printer.isDefault && <span className="printer-badge">predeterminada</span>}
                    </div>
                    <div className="printer-row-meta">
                      {DRIVER_LABELS[printer.driver]} · {ROLE_LABELS[printer.role]} · {printer.target}
                    </div>
                    {testResult[printer.id] && <div className="printer-row-test">{testResult[printer.id]}</div>}
                  </div>
                  <div className="printer-row-actions">
                    <button className="modal-btn-secondary" onClick={() => startEdit(printer)}>
                      Editar
                    </button>
                    <button className="modal-btn-secondary" onClick={() => handleTest(printer.id)} disabled={testPrinter.isPending}>
                      Probar
                    </button>
                    <button className="modal-btn-secondary" onClick={() => handleDelete(printer.id)}>
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="printer-form">
              <div className="printer-form-title">{editingId ? "Editar impresora" : "Nueva impresora"}</div>
              <label className="printer-field">
                Nombre
                <input className="modal-input printer-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="printer-field">
                Driver
                <select className="modal-input printer-input" value={form.driver} onChange={(e) => setForm({ ...form, driver: e.target.value as PrinterDriver })}>
                  {(Object.keys(DRIVER_LABELS) as PrinterDriver[]).map((d) => (
                    <option key={d} value={d}>
                      {DRIVER_LABELS[d]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="printer-field">
                Destino
                <input
                  className="modal-input printer-input"
                  placeholder={DRIVER_TARGET_HINT[form.driver]}
                  value={form.target}
                  onChange={(e) => setForm({ ...form, target: e.target.value })}
                />
              </label>
              <div className="printer-field-row">
                <label className="printer-field">
                  Ancho de papel
                  <select
                    className="modal-input printer-input"
                    value={form.paperWidth}
                    onChange={(e) => setForm({ ...form, paperWidth: e.target.value as PrinterPaperWidth })}
                  >
                    <option value="mm80">80 mm (42 col)</option>
                    <option value="mm58">58 mm (32 col)</option>
                  </select>
                </label>
                <label className="printer-field">
                  Rol
                  <select className="modal-input printer-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as PrinterRole })}>
                    {(Object.keys(ROLE_LABELS) as PrinterRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="printer-checkboxes">
                <label>
                  <input type="checkbox" checked={form.cut} onChange={(e) => setForm({ ...form, cut: e.target.checked })} /> Cortar papel
                </label>
                <label>
                  <input type="checkbox" checked={form.drawerPulse} onChange={(e) => setForm({ ...form, drawerPulse: e.target.checked })} /> Abrir cajón en efectivo
                </label>
                <label>
                  <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> Predeterminada para su rol
                </label>
              </div>

              {error && <div style={{ color: "var(--crit)", fontSize: 13.5 }}>{error}</div>}

              <div className="modal-actions">
                {editingId && (
                  <button className="modal-btn-secondary" onClick={startCreate}>
                    Cancelar edición
                  </button>
                )}
                <button className="modal-btn-primary" disabled={!form.name || !form.target || saving} onClick={handleSave}>
                  {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Agregar impresora"}
                </button>
              </div>
            </div>
          </div>

          <div className="printer-preview">
            <div className="printer-form-title">Vista previa ({form.paperWidth === "mm80" ? "80 mm" : "58 mm"})</div>
            <pre className="printer-preview-paper">{preview.data ?? "Cargando vista previa…"}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
