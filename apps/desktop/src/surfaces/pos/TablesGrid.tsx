import { formatMXN } from "@tacoos/core";
import { useState } from "react";
import { useCreateTable, useTables, useUpdateTable } from "../../hooks/useTables";
import { useAuthStore } from "../../stores/authStore";
import type { TableStatus, TableSummary } from "../../types/api";

const STATUS_LABELS: Record<TableStatus, string> = {
  libre: "Libre",
  ocupada: "Ocupada",
  reservada: "Reservada",
  por_pagar: "Por pagar",
};

export function TablesGrid({ onSelectTable }: { onSelectTable: (table: TableSummary) => void }) {
  const { data: tables, isLoading } = useTables();
  const user = useAuthStore((s) => s.user);
  const canManage = user?.permissions.includes("tables.manage") ?? false;
  const createTable = useCreateTable();
  const updateTable = useUpdateTable();
  const [newName, setNewName] = useState("");

  async function handleAdd() {
    if (!newName.trim()) return;
    await createTable.mutateAsync({ name: newName.trim() });
    setNewName("");
  }

  async function handleRelease(e: React.MouseEvent, table: TableSummary) {
    e.stopPropagation();
    await updateTable.mutateAsync({ id: table.id, input: { status: "libre" } });
  }

  return (
    <div>
      {canManage && (
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <input
            className="modal-input printer-input"
            placeholder="Nombre de mesa, ej. 7"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ maxWidth: 220 }}
          />
          <button className="modal-btn-primary" style={{ flex: "0 0 auto", padding: "8px 16px" }} onClick={handleAdd} disabled={createTable.isPending}>
            Agregar mesa
          </button>
        </div>
      )}

      {isLoading && <div className="pos-cart-empty">Cargando mesas…</div>}
      {!isLoading && (tables ?? []).length === 0 && <div className="pos-cart-empty">Todavía no hay mesas. {canManage && "Agrega la primera arriba."}</div>}

      <div className="tables-grid">
        {(tables ?? []).map((table) => (
          <button key={table.id} className={`table-card table-card-${table.status}`} onClick={() => onSelectTable(table)}>
            <div className="table-card-name">Mesa {table.name}</div>
            <div className="table-card-status">{STATUS_LABELS[table.status]}</div>
            {table.currentOrder && <div className="table-card-total">{formatMXN(table.currentOrder.totalCents)}</div>}
            {canManage && table.currentOrderId && (
              <span className="table-card-release" onClick={(e) => handleRelease(e, table)}>
                Liberar
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
