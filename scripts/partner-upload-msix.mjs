import { chromium } from "playwright";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const msix = path.join(root, "release", "store", "DevToolboxX-1.0.0.0-x64.msix");
const packagesUrl =
  "https://partner.microsoft.com/en-us/dashboard/products/9MZHQ9ND0RL7/submissions/1152921505702760153/packages";
const profileDir = path.join(root, ".playwright-partner-profile");

if (!fs.existsSync(msix)) {
  console.error("MSIX missing:", msix);
  process.exit(1);
}

console.log("Launching Chromium with persistent profile...");
const context = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  channel: "chrome",
  acceptDownloads: true,
  viewport: { width: 1400, height: 900 },
  args: ["--disable-blink-features=AutomationControlled"],
});

const page = context.pages()[0] || (await context.newPage());
page.setDefaultTimeout(120000);

console.log("Opening Packages page...");
await page.goto(packagesUrl, { waitUntil: "domcontentloaded" });

// Wait until either upload UI or login
const deadline = Date.now() + 180000;
while (Date.now() < deadline) {
  const url = page.url();
  const body = await page.locator("body").innerText().catch(() => "");
  if (/browse your files|Drag your packages/i.test(body)) break;
  if (/sign in|login\.microsoftonline|Pick an account/i.test(url + body)) {
    console.log("Waiting for you to finish Microsoft sign-in in the opened Chrome window...");
  }
  await page.waitForTimeout(2000);
}

const body = await page.locator("body").innerText();
if (!/browse your files|Drag your packages/i.test(body)) {
  console.error("Packages upload UI not available. Current URL:", page.url());
  console.error(body.slice(0, 500));
  await context.close();
  process.exit(2);
}

console.log("Uploading MSIX:", msix);
const input = page.locator('input[type="file"]').first();
await input.setInputFiles(msix);

// Wait for processing / package name to appear
console.log("Waiting for Partner Center to process package (can take several minutes)...");
const uploadDeadline = Date.now() + 15 * 60 * 1000;
let success = false;
while (Date.now() < uploadDeadline) {
  const text = await page.locator("body").innerText();
  if (/DevToolboxX-1\.0\.0\.0-x64\.msix|Bannysukumar\.DevToolboxX|Package upload.*success|Successfully uploaded|Processing complete/i.test(text)
      && !/Uploading|Processing your package|0%/i.test(text.split("\n").slice(0, 40).join("\n"))) {
    // soft success heuristics
  }
  if (/DevToolboxX|Bannysukumar\.DevToolboxX/i.test(text) && /1\.0\.0\.0/i.test(text)) {
    success = true;
    console.log("Package appears in Packages page.");
    break;
  }
  if (/error|failed|invalid package/i.test(text) && /upload/i.test(text)) {
    console.log("Possible upload error text detected; continuing to watch...");
  }
  await page.waitForTimeout(5000);
}

// Check Desktop device family and save
try {
  const desktop = page.getByLabel(/Windows 10\/11 Desktop/i);
  if (await desktop.count()) {
    if (!(await desktop.isChecked())) await desktop.check({ force: true });
  }
} catch {}

const save = page.getByRole("button", { name: /^Save$/i }).first();
if (await save.count()) {
  try {
    await save.click({ timeout: 5000 });
    console.log("Clicked Save on Packages.");
    await page.waitForTimeout(3000);
  } catch (e) {
    console.log("Save click skipped:", String(e.message || e));
  }
}

fs.writeFileSync(
  path.join(root, "release", "store", "partner-upload-status.json"),
  JSON.stringify(
    {
      success,
      url: page.url(),
      msix,
      at: new Date().toISOString(),
      snippet: (await page.locator("body").innerText()).slice(0, 2000),
    },
    null,
    2
  )
);

console.log("Done. success=", success);
console.log("Leaving browser open 20s for verification...");
await page.waitForTimeout(20000);
await context.close();
process.exit(success ? 0 : 3);
