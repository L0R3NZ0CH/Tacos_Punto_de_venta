// Same flow as smoke-test.mjs, but against the packaged executable
// (release/win-unpacked/TacoOS.exe) instead of the dev source tree.
import { _electron as electron } from "playwright-core";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const EXE_PATH = path.join(APP_DIR, "release", "win-unpacked", "TacoOS.exe");
const SHOT_DIR = process.env.SCREENSHOT_DIR || path.join(APP_DIR, ".shots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

function log(...args) {
  console.log(new Date().toISOString().slice(11, 19), ...args);
}

async function main() {
  log("launching packaged exe at", EXE_PATH);
  const app = await electron.launch({ executablePath: EXE_PATH, timeout: 30_000 });

  app.on("console", (msg) => log("[renderer console]", msg.type(), msg.text()));
  const proc = app.process();
  proc.stdout?.on("data", (d) => log("[main stdout]", d.toString().trim()));
  proc.stderr?.on("data", (d) => log("[main stderr]", d.toString().trim()));

  const page = await app.firstWindow();
  log("first window url:", page.url());
  page.on("pageerror", (err) => log("[pageerror]", err.message));

  await page.waitForSelector("#username", { timeout: 15_000 });
  const bridge = await page.evaluate(() => window.tacoos);
  log("window.tacoos:", JSON.stringify(bridge));

  await page.screenshot({ path: path.join(SHOT_DIR, "packaged-01-login.png") });

  await page.fill("#username", "admin");
  await page.fill("#password", "TacoOS#2026");
  await page.click('button[type="submit"]');

  try {
    await page.waitForSelector("text=Cambia tu contraseña", { timeout: 10_000 });
    log("reached change-password screen");
  } catch (e) {
    log("did NOT reach change-password screen:", e.message);
    log("body text:", await page.evaluate(() => document.body.innerText));
  }
  await page.screenshot({ path: path.join(SHOT_DIR, "packaged-02-after-login.png") });

  await app.close();
  log("done");
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
