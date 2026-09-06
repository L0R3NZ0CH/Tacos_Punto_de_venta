# TacoOS

Sistema de punto de venta para taquería. Aplicación de escritorio (Electron + React) con un servidor Fastify embebido y base de datos SQLite local.

El diseño completo de arquitectura, modelo de datos, API, impresión, CFDI y plan por fases está en [docs/plan-inicial.html](docs/plan-inicial.html). Este README cubre solo lo necesario para instalar, desarrollar y ejecutar el proyecto.

## Estado actual

**Fase 0 y Fase 1 completas** ("la taquería podría operar con esto mañana" — criterio de cierre del propio plan). Login con RBAC, base de datos con 27 tablas migradas, servidor embebido en el proceso principal de Electron, y un `.exe` que arranca, se auto-migra y se auto-siembra sin abrir una terminal.

Lo que existe hoy:

- Iniciar sesión, cambio de contraseña obligatorio en el primer uso, y la infraestructura completa (auditoría, permisos, tokens).
- Pantalla de venta: categorías, cuadrícula de productos, carrito y cobro en efectivo, tarjeta o mixto con cálculo de cambio.
- Motor de impresión de tickets (`packages/printing`, §10 del plan): documento de ticket agnóstico del renderer, salida ESC/POS calibrada para la Epson TM-T20 (CP858, corte, cajón de dinero), driver de red (TCP/RAW) y driver de Windows (cola RAW vía PowerShell, sin módulos nativos). El driver serie queda documentado pero no construido hasta confirmar la variante de interfaz de la impresora. Cada cobro intenta imprimir el ticket en la impresora predeterminada de la sucursal si hay una configurada — nunca bloquea la venta. Pantalla "Impresoras" (botón junto a "Salir", visible con el permiso `system.printers`) para configurar, probar y ver la vista previa antes de tener el equipo físico conectado.
- Descuentos con autorización supervisora (§00/§12 del plan): quien tiene `sales.discount` aplica el descuento directo desde el botón "Descuento" en la venta; quien no lo tiene ve un formulario para que un supervisor autorice con su usuario y contraseña (`POST /auth/authorize`), que emite un vale de un solo uso de vigencia corta — la sesión del cajero nunca se cierra, y la acción queda auditada con ambos usuarios. Mismo mecanismo disponible en el backend para cancelar una orden ya cobrada (`orders.cancel`).
- Administración de catálogo desde la app de escritorio: pantalla "Catálogo" (botón junto a "Impresoras", visible con el permiso `products.manage`) para crear y editar categorías y productos — precio, costo, disponibilidad, alta/baja lógica. Un cambio de precio exige capturar el motivo, que queda en `price_history`. "Desactivar" nunca borra el registro: solo dejan de verse en la pantalla de venta, pero siguen visibles (y reactivables) desde el propio admin.
- Administración de usuarios y roles (§3/§12 del plan): pantalla "Usuarios" (visible con `users.manage`) para crear cuentas con contraseña temporal (obligatorio cambiarla al primer login), reasignar rol, desactivar (revoca sus sesiones al instante) y restablecer contraseña. Pestaña "Roles y permisos" para crear roles nuevos y marcar, por módulo, qué puede hacer cada uno — el RBAC granular del plan, editable sin tocar código. Un administrador no puede desactivar su propia cuenta.
- Panel básico del día (botón "Panel", visible con `reports.view`): ventas del día, número de órdenes, ticket promedio y producto más vendido — calculado sobre el día de negocio de la sucursal (el corte configurable, no la fecha natural), no sobre órdenes pendientes ni canceladas. Se refresca solo cada 30 segundos.

**Fase 2 en curso — Mesas y Domicilio** (agregado al plan a petición: no estaba en el diseño original, ver §04/§05/§07/§13 de `docs/plan-inicial.html`). Botón "Mesas y domicilio" en la pantalla de venta:
- **Mesas**: mapa con estados (libre/ocupada/reservada/por pagar). Abrir una orden en una mesa la ocupa; cobrarla o cancelarla la libera sola. Crear y renombrar mesas requiere `tables.manage`; verlas y venderlas en ellas no — cualquiera con `orders.create` puede operar el mapa.
- **Domicilio**: canal `delivery` en la orden, con teléfono, dirección y una descripción del domicilio para encontrarlo ("casa azul, portón negro"). Tablero de pedidos activos con estado de entrega independiente del cobro (recibido → preparando → en camino → entregado — un domicilio pagado con tarjeta por adelantado sigue en el tablero hasta que el repartidor lo marca entregado) y un selector para asignar repartidor.
- **KDS** (botón "Cocina", visible con `kitchen.view` — que el rol trabajador ya tiene por defecto): botón "Enviar a cocina" en el carrito marca las partidas nuevas como enviadas (agregar más productos después solo manda lo nuevo, nunca reenvía lo ya en cocina) y, si hay una impresora con rol `kitchen` configurada, imprime la comanda — sin precios, texto grande. Pantalla de cocina en tarjetas por orden con cronómetro desde el envío (se pone en ámbar a los 5 minutos y en rojo a los 10), filtros por estado y un botón por partida para avanzarla: nueva → preparando → lista → entregada. Al entregarla desaparece del tablero.

Lo que falta de Fase 2: inventario y recetas, caja (cortes, fondo, movimientos), modo Taquero y respaldos. Ver el plan de fases completo en el documento de arquitectura.

## Requisitos

- **Node.js 20 o superior** (se probó con Node 24). Necesario para `node:sqlite`, usado en vez de un módulo nativo para evitar depender de un compilador C++ instalado.
- **Windows 10/11** para generar el instalador. El desarrollo funciona igual en cualquier plataforma que soporte Electron.
- **pnpm 9** (`npm install -g pnpm` si no lo tienes).

No hace falta Python, Visual Studio Build Tools ni ningún compilador: no hay módulos nativos en el proyecto (SQLite vía `node:sqlite`, hashing de contraseñas vía WebAssembly).

## Instalación

```bash
pnpm install
```

## Desarrollo

```bash
cd apps/desktop
pnpm dev
```

Abre Electron con recarga en caliente del renderer. El servidor se auto-migra y se auto-siembra la primera vez que arranca — no hace falta correr nada aparte.

**Usuario de prueba:** `admin` / `TacoOS#2026` — el primer inicio de sesión obliga a cambiar la contraseña.

### Nota para este equipo de desarrollo específico

Si tu terminal tiene `ELECTRON_RUN_AS_NODE=1` en el entorno (ocurre dentro de herramientas que a su vez corren sobre Electron), cualquier `electron.exe` se comporta como Node puro y la app no abre ninguna ventana, sin un error claro. Verifica con `echo $ELECTRON_RUN_AS_NODE` y, si está seteada, quítala para esa sesión antes de lanzar la app.

## Base de datos

SQLite local, sin servidor que administrar. Los comandos operan sobre `packages/db`:

```bash
pnpm db:generate   # genera una migración nueva a partir del esquema
pnpm db:migrate    # aplica migraciones pendientes
pnpm db:seed       # siembra datos de ejemplo (admin, categorías, productos)
```

Por defecto usan `./tacoos.dev.db` en `packages/db/`. En la app de escritorio, la base vive en la carpeta de datos de usuario de Electron (`%APPDATA%/TacoOS/tacoos.db`) y se gestiona sola.

## Pruebas

```bash
pnpm test          # todas las pruebas del monorepo
pnpm typecheck      # TypeScript en todos los paquetes
```

Cobertura actual: cálculo de dinero y precios (`packages/core`), migraciones y siembra (`packages/db`), documento de ticket / renderer ESC/POS / templates de venta y comanda de cocina (`packages/printing`), flujo completo de autenticación — login, bloqueo de cuenta, rotación de refresh token, cambio de contraseña —, administración de catálogo (categorías, productos, historial de precio, alta/baja lógica), administración de usuarios y roles (alta, desactivación con revocación de sesión, restablecer contraseña, permisos por rol), órdenes y cobro, impresión (configuración de impresoras, impresión automática al cobrar, reimpresión), autorización supervisora (vale de un solo uso para descuentos y cancelaciones), mesas y domicilio (ocupar/liberar automático, no permitir dos órdenes en la misma mesa, ciclo de estado de entrega, aislamiento por permiso), KDS (enviar a cocina sin reenviar lo ya enviado, cola filtrada por partidas pendientes, ciclo de estado por partida), y el panel del día (ventas, órdenes, ticket promedio, más vendido, filtrado por día de negocio) vía integración contra una base SQLite en memoria (`apps/server`).

## Compilar y generar el instalador

```bash
pnpm build                                          # compila todo el monorepo, en orden de dependencias
pnpm --filter @tacoos/desktop exec electron-builder  # empaqueta el .exe (usa `pnpm package` desde la raíz para hacer ambos pasos)
```

El resultado queda en `apps/desktop/release/`:

- `win-unpacked/TacoOS.exe` — la aplicación completa, funcional, sin empaquetar en un instalador de un solo archivo.
- `TacoOS-Setup.exe` — el instalador NSIS, **requiere que Windows permita crear symlinks** (Modo de desarrollador activado, o correr el comando como Administrador). electron-builder descarga herramientas de firma de código que incluyen symlinks de macOS aunque no se vayan a usar en un build de Windows; sin ese permiso, la descarga se extrae mal y el paso de NSIS falla. `win-unpacked/TacoOS.exe` no tiene esta limitación — es una app de Windows completamente funcional por sí sola.

Para activar Modo de desarrollador: Configuración → Privacidad y seguridad → Para desarrolladores → Modo de desarrollador.

## Variables de entorno

El servidor (`apps/server`) genera y persiste su propio `JWT_SECRET` la primera vez que arranca — nunca hay un secreto de ejemplo en el repositorio. Ver `apps/server/.env.example` para el resto de valores configurables (puerto, TTL de tokens, origen CORS). En la app de escritorio, estas variables se calculan solas apuntando a la carpeta de datos de usuario; no hace falta crear un `.env` a mano para desarrollo.

## Estructura del proyecto

```
tacoos/
├── apps/
│   ├── desktop/    # Electron + React — el ejecutable
│   └── server/     # Fastify — corre embebido en el proceso principal de Electron
├── packages/
│   ├── core/       # dominio puro: dinero, precios (sin base de datos)
│   ├── db/         # esquema Drizzle, migraciones, seed
│   ├── printing/   # motor de impresión: documento de ticket, renderer ESC/POS, drivers (red, Windows RAW)
│   └── shared/     # esquemas Zod, permisos, constantes — usado por servidor y escritorio
└── docs/
    └── plan-inicial.html   # arquitectura completa y plan de fases
```

Cada paquete del workspace expone su código compilado (`dist/`), no TypeScript crudo — así el proceso principal de Electron puede `import()` cualquiera de ellos en tiempo de ejecución sin un bundler. `pnpm build` en la raíz respeta el orden de dependencias (core → shared → db/printing → server → desktop) vía Turborepo.
