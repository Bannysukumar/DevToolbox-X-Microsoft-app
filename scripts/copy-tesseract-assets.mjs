import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'public', 'tesseract')
const copies = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm', 'tesseract-core-lstm.wasm'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm', 'tesseract-core-simd-lstm.wasm'],
  ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm', 'tesseract-core-relaxedsimd-lstm.wasm']
]
const langFile = path.join(outDir, 'eng.traineddata.gz')
const langUrl = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'

fs.mkdirSync(outDir, { recursive: true })

for (const [from, to] of copies) {
  const source = path.join(root, from)
  if (!fs.existsSync(source)) throw new Error(`Missing Tesseract asset: ${from}`)
  fs.copyFileSync(source, path.join(outDir, to))
}

if (!fs.existsSync(langFile) || fs.statSync(langFile).size < 1000) {
  const response = await fetch(langUrl)
  if (!response.ok) throw new Error(`Failed to download OCR language data (${response.status})`)
  fs.writeFileSync(langFile, Buffer.from(await response.arrayBuffer()))
}

console.log(`Wrote Tesseract OCR assets to ${outDir}`)
