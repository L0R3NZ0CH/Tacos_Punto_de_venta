export interface Category {
  id: string;
  name: string;
  color: string | null;
  sortOrder: number;
  active: boolean;
}

export interface CategoryInput {
  name: string;
  color?: string;
  sortOrder?: number;
  active?: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  priceCents: number;
  costCents: number;
  taxRateBp: number;
  taxIncluded: boolean;
  available: boolean;
  active: boolean;
  sortOrder: number;
}

export interface ProductInput {
  categoryId: string;
  name: string;
  description?: string;
  priceCents: number;
  costCents?: number;
  available?: boolean;
  active?: boolean;
  sortOrder?: number;
  priceChangeReason?: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  nameSnapshot: string;
  qty: number;
  unitPriceCents: number;
  discountCents: number;
  lineTotalCents: number;
  note: string | null;
  kitchenStatus: KitchenItemStatus | null;
  sentAt: number | null;
}

export interface Payment {
  id: string;
  method: "cash" | "card" | "transfer" | "other";
  amountCents: number;
  tenderedCents: number | null;
  changeCents: number | null;
}

export type DeliveryStatus = "recibido" | "preparando" | "en_camino" | "entregado" | "cancelado";

export interface Delivery {
  phone: string;
  address: string;
  addressReference: string | null;
  notes: string | null;
  status: DeliveryStatus;
  deliveredBy: string | null;
  requestedAt: number;
  dispatchedAt: number | null;
  deliveredAt: number | null;
}

export interface DeliveryCreateInput {
  phone: string;
  address: string;
  addressReference?: string;
  notes?: string;
}

export interface DeliveryUpdateInput {
  status?: DeliveryStatus;
  deliveredBy?: string;
  notes?: string;
}

export interface Order {
  id: string;
  folio: string;
  channel: "pos" | "mobile" | "delivery";
  tableId: string | null;
  status: "pending" | "paid" | "cancelled" | "refunded";
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  items: OrderItem[];
  payments: Payment[];
  delivery: Delivery | null;
}

export type TableStatus = "libre" | "ocupada" | "reservada" | "por_pagar";

export interface TableSummary {
  id: string;
  name: string;
  zone: string | null;
  seats: number | null;
  status: TableStatus;
  currentOrderId: string | null;
  currentOrder: { id: string; folio: string; totalCents: number; status: Order["status"] } | null;
}

export interface TableInput {
  name: string;
  zone?: string;
  seats?: number;
  status?: TableStatus;
}

export interface ActiveDelivery {
  id: string;
  folio: string;
  status: Order["status"];
  totalCents: number;
  delivery: Delivery;
}

export interface UserDirectoryEntry {
  id: string;
  fullName: string;
}

export interface AdminUser {
  id: string;
  username: string;
  fullName: string;
  roleId: string;
  roleName: string;
  active: boolean;
  mustChangePassword: boolean;
  lockedUntil: number | null;
}

export interface UserCreateInput {
  username: string;
  fullName: string;
  password: string;
  roleId: string;
}

export interface UserUpdateInput {
  fullName?: string;
  roleId?: string;
  active?: boolean;
}

export interface Role {
  id: string;
  key: string;
  name: string;
  isSystem: boolean;
  permissionKeys: string[];
}

export interface PermissionDef {
  key: string;
  module: string;
  description: string;
}

export interface DashboardSummary {
  businessDay: string;
  salesCents: number;
  orderCount: number;
  averageTicketCents: number;
  topProduct: { name: string; qty: number } | null;
}

export type PrinterDriver = "network" | "serial" | "windows_raw" | "pdf";
export type PrinterPaperWidth = "mm58" | "mm80";
export type PrinterRole = "ticket" | "kitchen" | "cash_cut";

export interface Printer {
  id: string;
  name: string;
  driver: PrinterDriver;
  target: string;
  paperWidth: PrinterPaperWidth;
  role: PrinterRole;
  charsPerLine: number;
  cut: boolean;
  drawerPulse: boolean;
  isDefault: boolean;
}

export interface PrinterInput {
  name: string;
  driver: PrinterDriver;
  target: string;
  paperWidth: PrinterPaperWidth;
  role: PrinterRole;
  cut: boolean;
  drawerPulse: boolean;
  isDefault: boolean;
}

export type KitchenItemStatus = "new" | "preparing" | "ready" | "delivered";

export interface KitchenQueueItem {
  id: string;
  nameSnapshot: string;
  qty: number;
  note: string | null;
  kitchenStatus: KitchenItemStatus;
  sentAt: number;
}

export interface KitchenQueueOrder {
  orderId: string;
  folio: string;
  contextLabel: string | null;
  items: KitchenQueueItem[];
}
