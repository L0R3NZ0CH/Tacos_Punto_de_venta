/**
 * Catálogo de permisos de TacoOS. Es la fuente única de verdad para RBAC:
 * se siembra en la tabla `permissions`, se valida en el middleware del
 * servidor y se usa en el cliente solo para ocultar controles (nunca para
 * autorizar — el servidor siempre vuelve a verificar).
 */
export interface PermissionDef {
  key: string;
  module: string;
  description: string;
}

export const PERMISSIONS = [
  // Usuarios y roles
  { key: "users.manage", module: "usuarios", description: "Crear, editar y desactivar usuarios y roles" },

  // Empleados
  { key: "employees.manage", module: "empleados", description: "Crear, editar y desactivar trabajadores" },

  // Productos y categorías
  { key: "products.manage", module: "productos", description: "Crear, editar y desactivar productos y categorías" },
  { key: "products.price_edit", module: "productos", description: "Cambiar el precio de un producto" },

  // Venta
  { key: "orders.create", module: "ventas", description: "Crear y modificar órdenes antes de cobrarlas" },
  { key: "orders.pay", module: "ventas", description: "Cobrar una orden" },
  { key: "orders.cancel", module: "ventas", description: "Cancelar una orden ya cobrada" },
  { key: "sales.discount", module: "ventas", description: "Aplicar descuentos a una orden" },
  { key: "sales.price_override", module: "ventas", description: "Cambiar el precio de una línea al vender" },
  { key: "sales.view_all", module: "ventas", description: "Consultar órdenes de todos los usuarios, no solo las propias" },

  // Caja
  { key: "cash.open", module: "caja", description: "Abrir un turno de caja" },
  { key: "cash.close", module: "caja", description: "Cerrar un turno de caja y realizar el corte" },
  { key: "cash.movement", module: "caja", description: "Registrar entradas, retiros y gastos de caja" },

  // Mesas y cocina
  { key: "tables.manage", module: "mesas", description: "Administrar el mapa y el estado de las mesas" },
  { key: "kitchen.view", module: "cocina", description: "Ver y actualizar la pantalla de cocina" },

  // Inventario
  { key: "inventory.manage", module: "inventario", description: "Administrar ingredientes, recetas y ajustes de existencia" },
  { key: "suppliers.manage", module: "inventario", description: "Administrar proveedores y compras" },

  // Clientes y fidelización
  { key: "customers.manage", module: "clientes", description: "Administrar clientes y su información" },
  { key: "loyalty.manage", module: "clientes", description: "Configurar y ajustar puntos de fidelización" },

  // Recursos humanos
  { key: "hr.view", module: "rh", description: "Ver nómina y préstamos de empleados" },
  { key: "hr.manage", module: "rh", description: "Administrar nómina y préstamos de empleados" },

  // Facturación
  { key: "invoicing.issue", module: "facturación", description: "Emitir y cancelar facturas CFDI" },
  { key: "invoicing.config", module: "facturación", description: "Configurar datos fiscales y proveedor de timbrado" },

  // Reportes y análisis
  { key: "reports.view", module: "reportes", description: "Ver reportes operativos (ventas, productos, inventario)" },
  { key: "reports.financial", module: "reportes", description: "Ver información financiera sensible (costos, utilidad, nómina)" },

  // Sistema
  { key: "audit.view", module: "sistema", description: "Ver el registro de auditoría" },
  { key: "system.settings", module: "sistema", description: "Modificar configuración crítica del sistema" },
  { key: "system.printers", module: "sistema", description: "Configurar impresoras" },
  { key: "system.backup", module: "sistema", description: "Crear y restaurar respaldos" },
] as const satisfies readonly PermissionDef[];

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const SYSTEM_ROLES = ["admin", "trabajador"] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

/** Permisos por defecto de los dos roles de sistema (§3). Editables después por el admin. */
export const DEFAULT_ROLE_PERMISSIONS: Record<SystemRole, PermissionKey[]> = {
  admin: PERMISSIONS.map((p) => p.key),
  trabajador: [
    "orders.create",
    "orders.pay",
    "kitchen.view",
  ],
};
