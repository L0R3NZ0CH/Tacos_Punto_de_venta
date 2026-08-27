// One-shot smoke test: launch, log in as the seeded admin, change password,
// add a product to the cart, check out in cash, screenshot along the way.
// Run with ELECTRON_RUN_AS_NODE unset (this shell's dev environment sets it
// globally, which makes electron.exe behave like plain `node` and silently
// breaks everything — see Gotchas in SKILL.md).
import { _electron as electron } from "playwright-core";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SHOT_DIR = process.env.SCREENSHOT_DIR || path.join(APP_DIR, ".shots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

function log(...args) {
  console.log(new Date().toISOString().slice(11, 19), ...args);
}

async function main() {
  log("launching electron at", APP_DIR);
  const app = await electron.launch({ args: [APP_DIR], timeout: 30_000 });

  app.on("console", (msg) => log("[renderer console]", msg.type(), msg.text()));
  const proc = app.process();
  proc.stdout?.on("data", (d) => log("[main stdout]", d.toString().trim()));
  proc.stderr?.on("data", (d) => log("[main stderr]", d.toString().trim()));

  const page = await app.firstWindow();
  page.on("pageerror", (err) => log("[pageerror]", err.message));

  await page.waitForSelector("#username", { timeout: 15_000 });
  await page.screenshot({ path: path.join(SHOT_DIR, "01-login.png") });

  await page.fill("#username", "admin");
  await page.fill("#password", "TacoOS#2026");
  await page.click('button[type="submit"]');

  await page.waitForSelector("text=Cambia tu contraseña", { timeout: 10_000 });
  log("reached change-password screen");
  await page.fill("#current", "TacoOS#2026");
  await page.fill("#new", "NuevaClaveSegura123");
  await page.fill("#confirm", "NuevaClaveSegura123");
  await page.click('button[type="submit"]');

  await page.waitForSelector(".pos-product", { timeout: 10_000 });
  log("reached POS screen");
  await page.screenshot({ path: path.join(SHOT_DIR, "02-pos-empty.png") });

  const firstProduct = await page.locator(".pos-product").first();
  const productName = await firstProduct.locator(".pos-product-name").innerText();
  await firstProduct.click();
  await firstProduct.click();
  await firstProduct.click();
  await page.waitForSelector(".pos-cart-item", { timeout: 10_000 });
  log(`added 3x "${productName}" to cart`);
  await page.screenshot({ path: path.join(SHOT_DIR, "03-pos-cart.png") });

  await page.click(".pos-checkout-btn");
  await page.waitForSelector(".modal-total", { timeout: 5_000 });
  const totalText = await page.locator(".modal-total").innerText();
  log("checkout modal total:", totalText);
  await page.fill(".modal-input", "1000");
  await page.screenshot({ path: path.join(SHOT_DIR, "04-checkout.png") });

  await page.click(".modal-btn-primary");
  await page.waitForSelector(".pos-cart-empty", { timeout: 10_000 });
  log("payment confirmed, cart reset");
  await page.screenshot({ path: path.join(SHOT_DIR, "05-after-payment.png") });

  await app.close();
  log("done");
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
