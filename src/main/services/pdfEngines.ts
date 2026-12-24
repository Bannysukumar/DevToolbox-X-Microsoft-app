import { app } from 'electron'
import { execFile } from 'child_process'
import fs from 'fs/promises'
import { accessSync } from 'fs'
import { createRequire } from 'module'
import os from 'os'
import path from 'path'
import { promisify } from 'util'
import zlib from 'zlib'

const execFileAsync = promisify(execFile)

export type PdfEngineAction =
  | 'qpdf-linearize'
  | 'qpdf-check'
  | 'qpdf-json'
  | 'qpdf-decompress'
  | 'qpdf-decrypt'
  | 'pdfcpu-validate'
  | 'pdfcpu-optimize'
  | 'native-convert'
  | 'tesseract-ocr'
  | 'tesseract-pdf'
  | 'heic-png'

function engineRoot(): string {
  const candidates = [
    path.join(process.resourcesPath, 'pdf-engines'),
    path.join(app.getAppPath(), 'resources', 'pdf-engines'),
    path.join(app.getAppPath(), '..', '..', 'resources', 'pdf-engines'),
    path.join(process.cwd(), 'resources', 'pdf-engines')
  ]
  for (const candidate of candidates) {
    try {
      accessSync(candidate)
      return candidate
    } catch {
      // try the next known location
    }
  }
  return app.isPackaged ? candidates[0] : candidates[1]
}

function enginePath(engine: 'qpdf' | 'pdfcpu' | 'tesseract'): string {
  if (engine === 'qpdf') return path.join(engineRoot(), 'qpdf', 'qpdf.exe')
  if (engine === 'pdfcpu') return path.join(engineRoot(), 'pdfcpu', 'pdfcpu.exe')
  return path.join(engineRoot(), 'tesseract', 'tesseract.exe')
}

function tessdataDir(): string {
  return path.join(engineRoot(), 'tesseract', 'tessdata')
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([length, typeBuf, data, crc])
}

function encodePng(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Buffer {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

async function decodeHeicToPng(inputPath: string, outputPath: string): Promise<void> {
  const runtime = path.join(engineRoot(), 'heic', 'decode.cjs')
  const decodeHeic = createRequire(runtime)(runtime) as (input: { buffer: Buffer }) => Promise<{
    width: number
    height: number
    data: Uint8ClampedArray
  }>
  const image = await decodeHeic({ buffer: await fs.readFile(inputPath) })
  await fs.writeFile(outputPath, encodePng(image.width, image.height, image.data))
}

async function findOnPath(command: string): Promise<string | null> {
  try {
    const finder = process.platform === 'win32' ? 'where' : 'which'
    const { stdout } = await execFileAsync(finder, [command], { timeout: 4000, windowsHide: true })
    return stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean) || null
  } catch {
    return null
  }
}

export async function bundledEngineStatus(): Promise<{ name: string; available: boolean; detail: string }[]> {
  const qpdf = enginePath('qpdf')
  const pdfcpu = enginePath('pdfcpu')
  const tesseract = enginePath('tesseract')
  return [
    { name: 'qpdf (bundled)', available: await exists(qpdf), detail: (await exists(qpdf)) ? qpdf : 'missing' },
    { name: 'pdfcpu (bundled)', available: await exists(pdfcpu), detail: (await exists(pdfcpu)) ? pdfcpu : 'missing' },
    { name: 'tesseract (bundled)', available: await exists(tesseract), detail: (await exists(tesseract)) ? tesseract : 'missing' },
    { name: 'HEIC decoder (bundled)', available: await exists(path.join(engineRoot(), 'heic', 'decode.cjs')), detail: (await exists(path.join(engineRoot(), 'heic', 'decode.cjs'))) ? path.join(engineRoot(), 'heic', 'decode.cjs') : 'missing' }
  ]
}

export async function runPdfEngine(
  action: PdfEngineAction,
  input: Uint8Array,
  password?: string,
  extras?: { filename?: string; target?: string }
): Promise<{ bytes?: Uint8Array; text?: string; error?: string; name?: string }> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dtx-pdf-'))
  const inputName = extras?.filename?.replace(/[<>:"/\\|?*]+/g, '_') || 'input.pdf'
  const inputPath = path.join(tempDir, inputName)
  const outputPath = path.join(tempDir, 'output.pdf')
  try {
    await fs.writeFile(inputPath, input)
    if (action === 'qpdf-linearize') {
      const args = password ? [`--password=${password}`, '--linearize', inputPath, outputPath] : ['--linearize', inputPath, outputPath]
      await execFileAsync(enginePath('qpdf'), args, { timeout: 60000, windowsHide: true })
      return { bytes: await fs.readFile(outputPath), name: 'linearized.pdf' }
    }
    if (action === 'qpdf-check') {
      const args = password ? [`--password=${password}`, '--check', inputPath] : ['--check', inputPath]
      const { stdout, stderr } = await execFileAsync(enginePath('qpdf'), args, { timeout: 60000, windowsHide: true })
      return { text: `${stdout}\n${stderr}`.trim() || 'qpdf check completed' }
    }
    if (action === 'qpdf-json') {
      const args = password ? [`--password=${password}`, '--json', inputPath] : ['--json', inputPath]
      const { stdout } = await execFileAsync(enginePath('qpdf'), args, { timeout: 60000, windowsHide: true, maxBuffer: 20_000_000 })
      return { text: stdout, bytes: Buffer.from(stdout, 'utf8'), name: 'document.json' }
    }
    if (action === 'qpdf-decompress') {
      const args = password
        ? [`--password=${password}`, '--stream-data=uncompress', '--decode-level=generalized', inputPath, outputPath]
        : ['--stream-data=uncompress', '--decode-level=generalized', inputPath, outputPath]
      await execFileAsync(enginePath('qpdf'), args, { timeout: 60000, windowsHide: true })
      return { bytes: await fs.readFile(outputPath), name: 'decompressed.pdf' }
    }
    if (action === 'qpdf-decrypt') {
      const args = password ? [`--password=${password}`, '--decrypt', inputPath, outputPath] : ['--decrypt', inputPath, outputPath]
      await execFileAsync(enginePath('qpdf'), args, { timeout: 60000, windowsHide: true })
      return { bytes: await fs.readFile(outputPath), name: 'decrypted.pdf' }
    }
    if (action === 'pdfcpu-validate') {
      const { stdout, stderr } = await execFileAsync(enginePath('pdfcpu'), ['validate', inputPath], { timeout: 60000, windowsHide: true })
      return { text: `${stdout}\n${stderr}`.trim() || 'pdfcpu validation completed' }
    }
    if (action === 'pdfcpu-optimize') {
      await execFileAsync(enginePath('pdfcpu'), ['optimize', inputPath, outputPath], { timeout: 60000, windowsHide: true })
      return { bytes: await fs.readFile(outputPath), name: 'optimized.pdf' }
    }
    if (action === 'tesseract-ocr' || action === 'tesseract-pdf') {
      const imagePath = path.join(tempDir, extras?.filename?.toLowerCase().endsWith('.png') ? 'page.png' : inputName)
      if (imagePath !== inputPath) await fs.writeFile(imagePath, input)
      const tessdata = tessdataDir()
      const tesseractBin = enginePath('tesseract')
      const tesseractOpts = {
        timeout: 120000,
        windowsHide: true,
        cwd: path.dirname(tesseractBin),
        env: { ...process.env, TESSDATA_PREFIX: tessdata }
      }
      if (action === 'tesseract-ocr') {
        const { stdout } = await execFileAsync(
          tesseractBin,
          [imagePath, 'stdout', '-l', 'eng', '--tessdata-dir', tessdata],
          { ...tesseractOpts, maxBuffer: 10_000_000 }
        )
        return { text: stdout }
      }
      const outBase = path.join(tempDir, 'ocr')
      await execFileAsync(tesseractBin, [imagePath, outBase, '-l', 'eng', '--tessdata-dir', tessdata, 'pdf'], tesseractOpts)
      return { bytes: await fs.readFile(`${outBase}.pdf`), name: 'ocr.pdf' }
    }
    if (action === 'heic-png') {
      const pngPath = path.join(tempDir, 'decoded.png')
      await decodeHeicToPng(inputPath, pngPath)
      return { bytes: await fs.readFile(pngPath), name: 'decoded.png' }
    }
    if (action === 'native-convert') {
      const target = extras?.target || 'pdf'
      const soffice = (await findOnPath(process.platform === 'win32' ? 'soffice' : 'libreoffice')) || (await findOnPath('soffice'))
      const pandoc = await findOnPath('pandoc')
      if (soffice) {
        await execFileAsync(soffice, ['--headless', '--convert-to', target, '--outdir', tempDir, inputPath], {
          timeout: 120000,
          windowsHide: true
        })
      } else if (pandoc && target === 'pdf') {
        const pandocOut = path.join(tempDir, 'output.pdf')
        await execFileAsync(pandoc, [inputPath, '-o', pandocOut], { timeout: 120000, windowsHide: true })
      } else {
        return { error: 'LibreOffice or Pandoc is required for this conversion and is not installed on this PC' }
      }
      const produced = (await fs.readdir(tempDir)).find((name) => name.toLowerCase().endsWith(`.${target}`) && name !== inputName)
      if (!produced) return { error: 'Native conversion did not produce an output file' }
      const bytes = await fs.readFile(path.join(tempDir, produced))
      return { bytes, name: produced }
    }
    return { error: 'Unsupported engine action' }
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string }
    return { error: [err.stderr, err.stdout, err.message].filter(Boolean).join('\n') || 'Engine failed' }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined)
  }
}
