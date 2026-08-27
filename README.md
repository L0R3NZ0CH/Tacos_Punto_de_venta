# TacoOS

Sistema de punto de venta para taquería. Aplicación de escritorio (Electron + React) con un servidor Fastify embebido y base de datos SQLite local.

El diseño completo de arquitectura, modelo de datos, API, impresión, CFDI y plan por fases está en [docs/plan-inicial.html](docs/plan-inicial.html). Este README cubre solo lo necesario para instalar, desarrollar y ejecutar el proyecto.

## Estado actual

**Fase 0 completa.** Login con RBAC, base de datos con 27 tablas migradas, servidor embebido en el proceso principal de Electron, y un `.exe` que arranca, se auto-migra y se auto-siembra sin abrir una terminal.

Lo que existe hoy: iniciar sesión, cambio de contraseña obligatorio en el primer uso, y la infraestructura completa (auditoría, permisos, tokens) sobre la que se construye el resto. La pantalla de venta, productos, caja, etc. (Fase 1 en adelante) todavía no están implementadas — ver el plan de fases en el documento de arquitectura.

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

Cobertura actual: cálculo de dinero y precios (`packages/core`), migraciones y siembra (`packages/db`), flujo completo de autenticación — login, bloqueo de cuenta, rotación de refresh token, cambio de contraseña — vía integración contra una base SQLite en memoria (`apps/server`).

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
│   └── shared/     # esquemas Zod, permisos, constantes — usado por servidor y escritorio
└── docs/
    └── plan-inicial.html   # arquitectura completa y plan de fases
```

Cada paquete del workspace expone su código compilado (`dist/`), no TypeScript crudo — así el proceso principal de Electron puede `import()` cualquiera de ellos en tiempo de ejecución sin un bundler. `pnpm build` en la raíz respeta el orden de dependencias (core → shared → db → server → desktop) vía Turborepo.
