/**
 * Nombres y cargas de los eventos de Socket.IO. Única definición compartida
 * por servidor, escritorio y móvil — evita que un nombre de evento se
 * escriba distinto en dos lados y el mensaje se pierda en silencio.
 */
export const SOCKET_EVENTS = {
  orderCreated: "order.created",
  orderUpdated: "order.updated",
  orderSent: "order.sent",
  orderPaid: "order.paid",
  orderCancelled: "order.cancelled",
  kitchenItemStatus: "kitchen.item.status",
  tableUpdated: "table.updated",
  inventoryLow: "inventory.low",
  cashSessionClosed: "cash.session.closed",
  printRequested: "print.requested",
} as const;

export type SocketEventName = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];

export function branchRoom(branchId: string): string {
  return `branch:${branchId}`;
}

export function kdsRoom(branchId: string): string {
  return `kds:${branchId}`;
}

export function posRoom(branchId: string): string {
  return `pos:${branchId}`;
}
