import { PDFDocument } from '@cantoo/pdf-lib'
import JSZip from 'jszip'
import * as UTIFModule from 'utif'
import { canvasToBytes } from './pdfRender'
import { baseName, bytesToBase64, base64ToBytes } from './pdfPages'
import type { PdfInputFile } from './pdfEngine'

const UTIF = (((UTIFModule as unknown as { default?: unknown }).default || UTIFModule) as unknown) as {
  decode(buffer: ArrayBuffer): { width: number; height: number }[]
  decodeImage(buffer: ArrayBuffer, ifd: { width: number; height: number }): void
  toRGBA8(ifd: { width: number; height: number }): Uint8Array
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function xmlToPlainText(value: string): string {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

async function canvasPdfFromRgba(width: number, height: number, rgba: Uint8Array): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  const image = ctx.createImageData(width, height)
  image.data.set(rgba.subarray(0, width * height * 4))
  ctx.putImageData(image, 0, 0)
  const png = await canvasToBytes(canvas, 'image/png')
  return pngToPdf(png, width, height)
}

export async function pngToPdf(png: Uint8Array, width?: number, height?: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const image = await doc.embedPng(png)
  const page = doc.addPage([width || image.width, height || image.height])
  page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() })
  return doc.save({ useObjectStreams: true })
}

export async function imagesToPdfBytes(images: { bytes: Uint8Array; name: string }[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (const item of images) {
    const bitmap = await createImageBitmap(new Blob([item.bytes.slice()]))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
    bitmap.close()
    const png = await canvasToBytes(canvas, 'image/png')
    const embedded = await doc.embedPng(png)
    const page = doc.addPage([embedded.width, embedded.height])
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height })
  }
  return doc.save({ useObjectStreams: true })
}

export async function decodeImageToPdf(file: PdfInputFile): Promise<Uint8Array> {
  try {
    const bitmap = await createImageBitmap(new Blob([file.bytes.slice()]))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
    bitmap.close()
    return pngToPdf(await canvasToBytes(canvas, 'image/png'), canvas.width, canvas.height)
  } catch {
    if (/\.tiff?$/i.test(file.name) || file.type.includes('tiff')) return tiffToPdf(file.bytes)
    if (/\.psd$/i.test(file.name)) return psdToPdf(file.bytes)
    if (/\.hei[cf]$/i.test(file.name) || /heic|heif/i.test(file.type)) {
      if (!window.electronAPI?.runPdfEngine) {
        throw new Error('This PC could not decode the HEIC image. Install HEIF support or export the photo as JPG/PNG.')
      }
      const decoded = await window.electronAPI.runPdfEngine({
        action: 'heic-png',
        base64: bytesToBase64(file.bytes),
        filename: file.name
      })
      if (decoded.error || !decoded.base64) {
        throw new Error(decoded.error || 'This PC could not decode the HEIC image. Install HEIF support or export the photo as JPG/PNG.')
      }
      return pngToPdf(base64ToBytes(decoded.base64))
    }
    throw new Error(`Could not decode ${file.name}`)
  }
}

export async function tiffToPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const copy = bytes.slice()
  const buffer = copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength)
  const ifds = UTIF.decode(buffer)
  if (!ifds.length) throw new Error('No TIFF pages were found')
  const doc = await PDFDocument.create()
  for (const ifd of ifds) {
    UTIF.decodeImage(buffer, ifd)
    const rgba = UTIF.toRGBA8(ifd)
    const canvas = document.createElement('canvas')
    canvas.width = ifd.width
    canvas.height = ifd.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')
    const image = ctx.createImageData(ifd.width, ifd.height)
    image.data.set(rgba)
    ctx.putImageData(image, 0, 0)
    const png = await canvasToBytes(canvas, 'image/png')
    const embedded = await doc.embedPng(png)
    const page = doc.addPage([embedded.width, embedded.height])
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height })
  }
  return doc.save({ useObjectStreams: true })
}

function readU32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
}

function readU16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

export function extractPsdPreview(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 30 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '8BPS') return null
  let offset = 26
  const colorModeLength = readU32(bytes, offset)
  offset += 4 + colorModeLength
  const resourcesLength = readU32(bytes, offset)
  offset += 4
  const end = Math.min(bytes.length, offset + resourcesLength)
  while (offset + 8 < end) {
    const sig = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3])
    if (sig !== '8BIM') break
    const id = readU16(bytes, offset + 4)
    const nameLen = bytes[offset + 6]
    const nameSize = nameLen + 1 + ((nameLen + 1) % 2)
    const sizeOffset = offset + 6 + nameSize
    const size = readU32(bytes, sizeOffset)
    const dataOffset = sizeOffset + 4
    if (id === 1036 && dataOffset + 28 < bytes.length) {
      const jpeg = bytes.subarray(dataOffset + 28, dataOffset + size)
      if (jpeg[0] === 0xff && jpeg[1] === 0xd8) return jpeg
    }
    offset = dataOffset + size + (size % 2)
  }
  return null
}

export async function psdToPdf(bytes: Uint8Array): Promise<Uint8Array> {
  const preview = extractPsdPreview(bytes)
  if (preview) {
    const doc = await PDFDocument.create()
    const image = await doc.embedJpg(preview)
    const page = doc.addPage([image.width, image.height])
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
    return doc.save({ useObjectStreams: true })
  }
  throw new Error('This PSD has no readable preview image')
}

async function zipImagesAndText(bytes: Uint8Array): Promise<{ images: { name: string; bytes: Uint8Array }[]; text: string }> {
  const zip = await JSZip.loadAsync(bytes)
  const images: { name: string; bytes: Uint8Array }[] = []
  const texts: string[] = []
  const names = Object.keys(zip.files).sort()
  for (const name of names) {
    const entry = zip.files[name]
    if (entry.dir) continue
    if (/\.(png|jpe?g|webp|gif|bmp|tif{1,2})$/i.test(name)) {
      images.push({ name, bytes: await entry.async('uint8array') })
    } else if (/\.(xml|xhtml|html|htm|txt|fpage)$/i.test(name)) {
      const raw = await entry.async('string')
      const glyphs = [...raw.matchAll(/UnicodeString="([^"]+)"/g)].map((match) => match[1])
      texts.push(glyphs.length ? glyphs.join(' ') : xmlToPlainText(raw))
    }
  }
  return { images, text: texts.filter(Boolean).join('\n\n') }
}

export async function archiveDocumentToPdf(
  file: PdfInputFile,
  htmlToPdf: (html: string) => Promise<Uint8Array>
): Promise<Uint8Array> {
  const packed = await zipImagesAndText(file.bytes)
  if (packed.images.length) {
    try {
      return await imagesToPdfBytes(packed.images)
    } catch {
      // fall through to text conversion
    }
  }
  if (!packed.text.trim()) throw new Error(`No readable pages were found in ${file.name}`)
  return htmlToPdf(`<pre style="font-family:Segoe UI,sans-serif;white-space:pre-wrap">${escapeHtml(packed.text)}</pre>`)
}

function palmDocDecompress(data: Uint8Array): Uint8Array {
  const out: number[] = []
  let i = 0
  while (i < data.length) {
    const byte = data[i++]
    if (byte === 0) out.push(0)
    else if (byte <= 8) {
      for (let n = 0; n < byte && i < data.length; n++) out.push(data[i++])
    } else if (byte <= 0x7f) out.push(byte)
    else if (byte <= 0xbf) {
      if (i >= data.length) break
      const next = data[i++]
      const distance = ((byte << 8) | next) >> 3 & 0x7ff
      const length = (next & 7) + 3
      for (let n = 0; n < length; n++) out.push(out[out.length - distance] || 32)
    } else {
      out.push(32, byte ^ 0x80)
    }
  }
  return Uint8Array.from(out)
}

export function extractMobiText(bytes: Uint8Array): string {
  if (bytes.length < 86) throw new Error('MOBI file is too small')
  const recordCount = readU16(bytes, 76)
  const offsets: number[] = []
  for (let i = 0; i < recordCount; i++) offsets.push(readU32(bytes, 78 + i * 8))
  offsets.push(bytes.length)
  if (offsets.length < 2) throw new Error('MOBI file has no text records')
  const header = bytes.subarray(offsets[0], offsets[1])
  const compression = readU16(header, 0)
  const textRecords = Math.min(readU16(header, 8), recordCount - 1)
  const parts: string[] = []
  for (let i = 1; i <= textRecords; i++) {
    const chunk = bytes.subarray(offsets[i], offsets[i + 1])
    const decoded = compression === 2 ? palmDocDecompress(chunk) : chunk
    parts.push(new TextDecoder('utf-8', { fatal: false }).decode(decoded))
  }
  return xmlToPlainText(parts.join('\n'))
}

export function extractPrintableText(bytes: Uint8Array): string {
  const utf16: string[] = []
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = bytes[i] | (bytes[i + 1] << 8)
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code < 127)) utf16.push(String.fromCharCode(code))
    else if (utf16.length && utf16[utf16.length - 1] !== '\n') utf16.push('\n')
  }
  const ascii = new TextDecoder('latin1').decode(bytes).replace(/[^\x09\x0a\x0d\x20-\x7e]+/g, '\n')
  const best = (utf16.join('').match(/[A-Za-z0-9]{4,}/g) || []).length > (ascii.match(/[A-Za-z0-9]{4,}/g) || []).length
    ? utf16.join('')
    : ascii
  const cleaned = best.replace(/\n{3,}/g, '\n\n').trim()
  if (cleaned.length < 8) throw new Error('No readable text was found in this file')
  return cleaned.slice(0, 200000)
}

export async function officeZipToPdf(
  file: PdfInputFile,
  htmlToPdf: (html: string) => Promise<Uint8Array>
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(file.bytes)
  if (zip.file('word/document.xml') || zip.file('content.xml')) {
    return archiveDocumentToPdf(file, htmlToPdf)
  }
  throw new Error('Not an Office Open XML package')
}

export async function binaryDocumentToPdf(
  file: PdfInputFile,
  htmlToPdf: (html: string) => Promise<Uint8Array>
): Promise<Uint8Array> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.psd')) return psdToPdf(file.bytes)
  if (name.endsWith('.mobi') || name.endsWith('.azw')) {
    const text = extractMobiText(file.bytes)
    return htmlToPdf(`<pre style="font-family:Segoe UI,sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre>`)
  }
  if (file.bytes[0] === 0x50 && file.bytes[1] === 0x4b) {
    try {
      return await officeZipToPdf(file, htmlToPdf)
    } catch {
      return await archiveDocumentToPdf(file, htmlToPdf)
    }
  }
  const text = extractPrintableText(file.bytes)
  return htmlToPdf(`<h1>${escapeHtml(baseName(file.name))}</h1><pre style="white-space:pre-wrap">${escapeHtml(text)}</pre>`)
}

export function deskewCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = source.getContext('2d')
  if (!ctx) return source
  const { width, height } = source
  const data = ctx.getImageData(0, 0, width, height).data
  let bestAngle = 0
  let bestScore = -1
  for (let angle = -8; angle <= 8; angle += 0.5) {
    const rad = (angle * Math.PI) / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const rows = new Array(height).fill(0)
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const i = (y * width + x) * 4
        if (data[i] + data[i + 1] + data[i + 2] < 420) {
          const ry = Math.round(x * sin + y * cos)
          if (ry >= 0 && ry < height) rows[ry]++
        }
      }
    }
    const score = rows.reduce((sum, value) => sum + value * value, 0)
    if (score > bestScore) {
      bestScore = score
      bestAngle = angle
    }
  }
  if (Math.abs(bestAngle) < 0.4) return source
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const out = canvas.getContext('2d')
  if (!out) return source
  out.fillStyle = '#fff'
  out.fillRect(0, 0, width, height)
  out.translate(width / 2, height / 2)
  out.rotate((-bestAngle * Math.PI) / 180)
  out.drawImage(source, -width / 2, -height / 2)
  return canvas
}

export { canvasPdfFromRgba }
