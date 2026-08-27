export interface Category {
  id: string;
  name: string;
  color: string | null;
  sortOrder: number;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  priceCents: number;
  taxRateBp: number;
  taxIncluded: boolean;
  available: boolean;
  active: boolean;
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
}

export interface Payment {
  id: string;
  method: "cash" | "card" | "transfer" | "other";
  amountCents: number;
  tenderedCents: number | null;
  changeCents: number | null;
}

export interface Order {
  id: string;
  folio: string;
  status: "pending" | "paid" | "cancelled" | "refunded";
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  items: OrderItem[];
  payments: Payment[];
}
