/**
 * Capture real product UI screenshots for Microsoft Store listing.
 * Screenshots must be direct captures of the running app (not splash/logo).
 */
import { _electron as electron } from 'playwright'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'release', 'store', 'listing')
const mainPath = path.join(root, 'dist-electron', 'main', 'main.js')

fs.mkdirSync(outDir, { recursive: true })

async function shot(page, name) {
  const file = path.join(outDir, name)
  await page.screenshot({ path: file, type: 'png' })
  const stat = fs.statSync(file)
  console.log(`saved ${name} (${stat.size} bytes)`)
}

async function openTool(page, name) {
  await page.getByRole('button', { name: 'All Tools' }).click()
  await page.waitForTimeout(400)
  await page.getByPlaceholder('Filter tools…').fill(name)
  await page.waitForTimeout(350)
  await page.getByText(name, { exact: true }).first().click()
  await page.waitForTimeout(700)
}

const app = await electron.launch({
  args: [mainPath],
  env: {
    ...process.env,
    ELECTRON_DISABLE_SECURITY_WARNINGS: 'true'
  }
})

try {
  const page = await app.firstWindow({ timeout: 30000 })
  await page.waitForLoadState('domcontentloaded')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.waitForTimeout(1200)

  await shot(page, 'screenshot-01-dashboard-1366x768.png')

  await page.getByRole('button', { name: 'All Tools' }).click()
  await page.waitForTimeout(700)
  await shot(page, 'screenshot-02-all-tools-1366x768.png')

  await openTool(page, 'JSON Formatter')
  await page.getByRole('button', { name: 'Pretty Print' }).click()
  await page.waitForTimeout(400)
  await shot(page, 'screenshot-03-json-formatter-1366x768.png')

  await openTool(page, 'JWT Decoder')
  await page.waitForTimeout(500)
  await shot(page, 'screenshot-04-jwt-decoder-1366x768.png')

  await openTool(page, 'API Tester')
  const send = page.getByRole('button', { name: /send/i }).first()
  if (await send.count()) {
    await send.click()
    await page.waitForTimeout(2500)
  }
  await shot(page, 'screenshot-05-api-tester-1366x768.png')

  await openTool(page, 'Hash Generator')
  await page.waitForTimeout(500)
  await shot(page, 'screenshot-06-hash-generator-1366x768.png')

  await page.keyboard.press('Control+K')
  await page.waitForTimeout(500)
  await shot(page, 'screenshot-07-command-palette-1366x768.png')
  await page.keyboard.press('Escape')
} finally {
  await app.close()
}
