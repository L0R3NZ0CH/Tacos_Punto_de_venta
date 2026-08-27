// REPL driver for TacoOS desktop (Electron + React). Windows-native, no
// xvfb (there's a real desktop session). Uses playwright-core's Electron
// support to launch the built app and drive its window.
// Run from apps/desktop/. Wrap in tmux; send-keys commands, capture-pane output.
import { _electron as electron } from "playwright-core";
import * as readline from "node:readline";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SHOT_DIR = process.env.SCREENSHOT_DIR || path.join(APP_DIR, ".shots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

let app = null;
let page = null;

const COMMANDS = {
  async launch() {
    if (app) return console.log("already launched");
    // dist-electron/main.js must exist — run `pnpm build` first.
    app = await electron.launch({
      args: [APP_DIR],
      timeout: 30_000,
    });
    page = app.windows()[0] ?? (await app.firstWindow());
    console.log("launched.", app.windows().length, "windows:");
    for (const w of app.windows()) console.log(" ", w.url());
  },

  async ss(name) {
    if (!page) return console.log("ERROR: launch first");
    const f = path.join(SHOT_DIR, (name || `ss-${Date.now()}`) + ".png");
    await page.screenshot({ path: f });
    console.log("screenshot:", f);
  },

  async click(sel) {
    if (!page) return console.log("ERROR: launch first");
    const r = await page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return "NOT_FOUND";
      el.click();
      return "OK";
    }, sel);
    console.log("click", sel, "->", r);
  },

  async fill(args) {
    if (!page) return console.log("ERROR: launch first");
    const idx = args.indexOf(" ");
    const sel = args.slice(0, idx);
    const value = args.slice(idx + 1);
    const r = await page.evaluate(
      ({ s, v }) => {
        const el = document.querySelector(s);
        if (!el) return "NOT_FOUND";
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        setter.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        return "OK";
      },
      { s: sel, v: value },
    );
    console.log("fill", sel, "->", r);
  },

  async text(sel) {
    if (!page) return console.log("ERROR: launch first");
    console.log(await page.evaluate((s) => (s ? document.querySelector(s)?.innerText : document.body.innerText) ?? "(null)", sel || null));
  },

  async wait(sel) {
    if (!page) return console.log("ERROR: launch first");
    try {
      await page.waitForSelector(sel, { timeout: 10_000 });
      console.log("found:", sel);
    } catch {
      console.log("TIMEOUT:", sel);
    }
  },

  async windows() {
    if (!app) return console.log("ERROR: launch first");
    for (const w of app.windows()) console.log(" ", w.url());
  },

  async quit() {
    if (app) await app.close().catch(() => {});
    app = null;
    page = null;
  },
  help() {
    console.log("commands:", Object.keys(COMMANDS).join(", "));
  },
};

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: "driver> " });

rl.on("line", async (line) => {
  const spaceIdx = line.trim().indexOf(" ");
  const cmd = spaceIdx === -1 ? line.trim() : line.trim().slice(0, spaceIdx);
  const rest = spaceIdx === -1 ? "" : line.trim().slice(spaceIdx + 1);
  if (!cmd) return rl.prompt();
  const fn = COMMANDS[cmd];
  if (!fn) {
    console.log("unknown:", cmd, "- try: help");
    return rl.prompt();
  }
  try {
    await fn(rest);
  } catch (e) {
    console.log("ERROR:", e.message);
  }
  if (cmd === "quit") {
    rl.close();
    process.exit(0);
  }
  rl.prompt();
});
rl.on("close", async () => {
  await COMMANDS.quit();
  process.exit(0);
});

console.log("TacoOS desktop driver - 'help' for commands, 'launch' to start");
rl.prompt();
