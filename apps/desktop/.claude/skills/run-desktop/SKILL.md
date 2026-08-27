---
name: run-desktop
description: Build, run, and drive the TacoOS Electron desktop app. Use when asked to start the desktop app, take a screenshot of it, build it, or interact with its UI.
---

TacoOS is an Electron + React desktop app. Its main process embeds the
Fastify server directly (no child process) and auto-migrates/seeds SQLite
on first launch. All paths below are relative to `apps/desktop/`.

## Build

```bash
cd ../../..   # repo root
pnpm turbo run build --filter=@tacoos/desktop...
```

This must build core → shared → db → server → desktop in that order
(Turborepo's `dependsOn: ["^build"]` handles it). Building `desktop` alone
with `pnpm --filter @tacoos/desktop build` only rebuilds the Electron/Vite
parts — it will silently use stale compiled output for the workspace
dependencies if they haven't been built.

## Run — one-shot smoke test (agent path)

```bash
cd apps/desktop
env -u ELECTRON_RUN_AS_NODE node .claude/skills/run-desktop/smoke-test.mjs
```

Launches the built app, logs in as the seeded admin, and screenshots the
login screen and the post-login change-password screen to `.shots/`
(override with `SCREENSHOT_DIR`). Prints main-process and renderer console
output inline — read it, don't just check the exit code.

## Run — interactive REPL driver

```bash
cd apps/desktop
env -u ELECTRON_RUN_AS_NODE node .claude/skills/run-desktop/driver.mjs
```

A stdin REPL for poking the running app interactively (no tmux available
in this environment, so it's typically driven one command at a time rather
than via send-keys).

| command | what it does |
|---|---|
| `launch` | launch the app, wait for the first window |
| `ss [name]` | screenshot → `.shots/<name>.png` |
| `click <css-sel>` | click element via DOM `.click()` |
| `fill <css-sel> <value>` | set an input's value and fire `input` |
| `text [css-sel]` | print innerText |
| `wait <css-sel>` | wait for element, 10s timeout |
| `windows` | list open windows |
| `quit` | close app, exit |

## Run — human path

```bash
cd apps/desktop
pnpm dev   # Vite + Electron together, hot reload
```

## Seeded credentials

Username `admin`, password `TacoOS#2026` (forces a password change on
first login — this is intentional, see `packages/db/src/seed/seed.ts`).

## Dev-run database is persistent, not ephemeral

Unlike the test suite (SQLite `:memory:`), a real launch — `pnpm dev`, the
smoke test, the driver — writes to `%APPDATA%/@tacoos/tacoos.db` (dev/
unpackaged name; the packaged app uses `%APPDATA%/TacoOS/tacoos.db`
instead, from `productName` in `package.json`). Re-running the smoke test
after a successful run will find the admin password already changed and
the seeded products already in a cart from last time — it doesn't fail
loudly, it just skips steps that no longer apply (e.g. the "change
password" screen never appears because `mustChangePassword` is already
false), which reads as a mysterious timeout. Clear state between runs:

```bash
rm -rf "$APPDATA/@tacoos"
```

## Gotchas

- **`ELECTRON_RUN_AS_NODE=1` is set globally in this dev shell** (inherited
  from the Electron-based tooling running this session). With it set,
  `electron.exe` behaves like plain `node`: no window, no app/BrowserWindow
  API, `require("electron")` returns a path string instead of the real
  module. Symptoms are misleading (`SyntaxError` on named imports from
  `"electron"`, or `TypeError: Cannot read properties of undefined (reading
  'whenReady')`) and look like an ESM/CJS interop bug — it isn't. Always
  launch electron.exe with `env -u ELECTRON_RUN_AS_NODE`.
- **Preload filename is `preload.mjs`, not `preload.js`** — vite-plugin-electron
  emits an `.mjs` extension for the preload build. `main.ts` must reference
  it by that exact name or `contextBridge.exposeInMainWorld` silently never
  runs and `window.tacoos` is `undefined` in the renderer with no error.
- **`@tacoos/server` is deliberately NOT bundled into the Electron main
  chunk.** It's marked `external` in `vite.config.ts`. Fastify's plugin
  loader (`avvio`) has internal CJS `require()` calls that Rollup can't
  statically convert when bundled into one ESM file — the app crashes with
  `ReferenceError: require is not defined` deep inside Fastify plugin
  registration. Node resolves `@tacoos/server` natively at runtime instead
  (same code path already verified via `tsx` in dev), which requires the
  workspace packages (`@tacoos/core/db/shared/server`) to be built to real
  `dist/*.js` — see the NodeNext/`.js`-extension note below.
- **Every workspace package's relative imports need explicit `.js`
  extensions** (`from "./client.js"`, not `"./client"`). `moduleResolution:
  "NodeNext"` requires it once code is genuinely `require()`/`import()`-ed
  by Node instead of run through a bundler or `tsx`. Bundler-mode resolution
  (used by Vite/Vitest/tsx during dev) accepts both forms, so this is safe
  to do everywhere.
- **Migration SQL files are data, not code.** `packages/db`'s migration
  runner locates `packages/db/migrations` relative to its own
  `import.meta.url` — correct once compiled to `packages/db/dist/migrate.js`,
  but meaningless if that code ever gets bundled elsewhere. `vite.config.ts`
  has a `copyMigrations` plugin that copies the folder into
  `dist-electron/migrations`, and `buildApp({ migrationsFolder })` in
  `electron/main.ts` points at that copy explicitly.
- **No tmux in this shell.** The REPL driver still works run directly and
  driven one line at a time; there's just no send-keys/capture-pane
  automation available here.

## Troubleshooting

- **Login says "No se pudo conectar con el servidor" but the window
  renders:** check `window.tacoos` in the smoke test output — if
  `undefined`, it's the preload-filename gotcha above, not a network issue.
- **Timeout waiting for the first window, no console output at all:**
  almost always `ELECTRON_RUN_AS_NODE` — unset it.
- **`Cannot find module '@tacoos/db'` or similar at runtime:** a workspace
  dependency wasn't built. Run the full `pnpm turbo run build
  --filter=@tacoos/desktop...` from the repo root.
