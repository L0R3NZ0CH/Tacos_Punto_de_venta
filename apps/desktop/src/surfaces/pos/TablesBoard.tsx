import { useState } from "react";
import type { DeliveryCreateInput, TableSummary } from "../../types/api";
import { DeliveryBoard } from "./DeliveryBoard";
import { DeliveryModal } from "./DeliveryModal";
import { TablesGrid } from "./TablesGrid";

type SubTab = "tables" | "delivery";

export function TablesBoard({
  onSelectTable,
  onStartDelivery,
  onResumeDelivery,
}: {
  onSelectTable: (table: TableSummary) => void;
  onStartDelivery: (input: DeliveryCreateInput) => Promise<void>;
  onResumeDelivery: (orderId: string) => void;
}) {
  const [subTab, setSubTab] = useState<SubTab>("tables");
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);

  return (
    <div className="pos-tables-board">
      <div className="admin-tabs" style={{ marginBottom: 16 }}>
        <button className={`admin-tab ${subTab === "tables" ? "active" : ""}`} onClick={() => setSubTab("tables")}>
          Mesas
        </button>
        <button className={`admin-tab ${subTab === "delivery" ? "active" : ""}`} onClick={() => setSubTab("delivery")}>
          Domicilio
        </button>
      </div>

      {subTab === "tables" ? (
        <TablesGrid onSelectTable={onSelectTable} />
      ) : (
        <DeliveryBoard onSelectDelivery={onResumeDelivery} onNewDelivery={() => setDeliveryModalOpen(true)} />
      )}

      {deliveryModalOpen && (
        <DeliveryModal
          onClose={() => setDeliveryModalOpen(false)}
          onSubmit={async (input) => {
            await onStartDelivery(input);
            setDeliveryModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
