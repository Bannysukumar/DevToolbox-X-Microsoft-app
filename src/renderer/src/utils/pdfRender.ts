import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream } from '@cantoo/pdf-lib'

const uint8Proto = Uint8Array.prototype as Uint8Array & { toHex?: () => string }
if (typeof uint8Proto.toHex !== 'function') {
  Object.defineProperty(Uint8Array.prototype, 'toHex', {
    value(this: Uint8Array) {
      let out = ''
      for (let i = 0; i < this.length; i++) out += this[i].toString(16).padStart(2, '0')
      return out
    }
  })
}

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker

export async function canvasToBytes(
  canvas: HTMLCanvasElement,
  mime: 'image/jpeg' | 'image/png' = 'image/png',
  quality = 0.92
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error('Could not encode page image'))
    }, mime, quality)
  })
  return new Uint8Array(await blob.arrayBuffer())
}

export async function loadPdfJs(bytes: Uint8Array, password?: string) {
  return pdfjs.getDocument({
    data: bytes.slice(),
    password: password || undefined
  }).promise
}

export async function extractPdfText(bytes: Uint8Array, password?: string): Promise<string> {
  const doc = await loadPdfJs(bytes, password)
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    pages.push(text)
  }
  return pages.map((text, i) => `--- Page ${i + 1} ---\n${text}`).join('\n\n')
}

function filterNames(filter: unknown): string[] {
  if (!filter) return []
  if (filter instanceof PDFArray) {
    return filter.asArray().map((item) => String(item))
  }
  return [String(filter)]
}

async function pixelsToPng(width: number, height: number, data: Uint8Array, channels: number): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  const pixels = ctx.createImageData(width, height)
  if (channels === 4 && data.length >= width * height * 4) {
    pixels.data.set(data.subarray(0, width * height * 4))
  } else if (channels === 3 && data.length >= width * height * 3) {
    for (let p = 0, q = 0; q < pixels.data.length; p += 3, q += 4) {
      pixels.data[q] = data[p]
      pixels.data[q + 1] = data[p + 1]
      pixels.data[q + 2] = data[p + 2]
      pixels.data[q + 3] = 255
    }
  } else if (channels === 1 && data.length >= width * height) {
    for (let p = 0, q = 0; p < width * height; p++, q += 4) {
      pixels.data[q] = data[p]
      pixels.data[q + 1] = data[p]
      pixels.data[q + 2] = data[p]
      pixels.data[q + 3] = 255
    }
  } else {
    throw new Error('Unsupported image pixel layout')
  }
  ctx.putImageData(pixels, 0, 0)
  return canvasToBytes(canvas, 'image/png')
}

export async function extractPdfImages(
  bytes: Uint8Array,
  password?: string
): Promise<{ name: string; bytes: Uint8Array }[]> {
  const doc = await PDFDocument.load(bytes, {
    password: password || undefined,
    ignoreEncryption: false,
    throwOnInvalidObject: false
  })
  const images: { name: string; bytes: Uint8Array }[] = []

  for (const [pageIndex, page] of doc.getPages().entries()) {
    const resources = page.node.Resources()
    const xObject = resources?.lookup(PDFName.of('XObject'))
    if (!(xObject instanceof PDFDict)) continue
    for (const [name, value] of xObject.entries()) {
      const stream = doc.context.lookup(value)
      if (!(stream instanceof PDFRawStream)) continue
      const subtype = stream.dict.lookup(PDFName.of('Subtype'))
      if (String(subtype) !== '/Image') continue
      const width = stream.dict.lookup(PDFName.of('Width'), PDFNumber)?.asNumber() || 0
      const height = stream.dict.lookup(PDFName.of('Height'), PDFNumber)?.asNumber() || 0
      if (!width || !height) continue
      const filters = filterNames(stream.dict.lookup(PDFName.of('Filter')))
      const base = `page-${pageIndex + 1}-${name.decodeText() || `image-${images.length + 1}`}`
      if (filters.some((filter) => filter.includes('DCTDecode'))) {
        images.push({ name: `${base}.jpg`, bytes: stream.getContents() })
        continue
      }
      try {
        const decoded = decodePDFRawStream(stream).decode()
        const colorSpace = String(stream.dict.lookup(PDFName.of('ColorSpace')) || '/DeviceRGB')
        const channels = colorSpace.includes('Gray') ? 1 : colorSpace.includes('CMYK') ? 4 : decoded.length >= width * height * 4 ? 4 : 3
        images.push({ name: `${base}.png`, bytes: await pixelsToPng(width, height, decoded, channels === 4 && colorSpace.includes('CMYK') ? 4 : channels) })
      } catch {
        // skip unsupported image encodings
      }
    }
  }
  return images
}

export async function renderPdfPages(
  bytes: Uint8Array,
  options?: { password?: string; scale?: number; mime?: 'image/jpeg' | 'image/png'; quality?: number; maxPages?: number }
): Promise<{ dataUrl: string; width: number; height: number; bytes: Uint8Array }[]> {
  const doc = await loadPdfJs(bytes, options?.password)
  const scale = options?.scale ?? 1.5
  const mime = options?.mime ?? 'image/jpeg'
  const quality = options?.quality ?? 0.86
  const limit = Math.min(doc.numPages, options?.maxPages ?? doc.numPages)
  const pages: { dataUrl: string; width: number; height: number; bytes: Uint8Array }[] = []

  for (let i = 1; i <= limit; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')
    await page.render({ canvasContext: ctx, viewport, canvas }).promise
    const dataUrl = canvas.toDataURL(mime, quality)
    pages.push({
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      bytes: await canvasToBytes(canvas, mime, quality)
    })
  }
  return pages
}

export function summarizeText(text: string, maxSentences = 6): string {
  const clean = text.replace(/--- Page \d+ ---/g, ' ').replace(/\s+/g, ' ').trim()
  if (!clean) return 'No extractable text was found in this PDF.'
  const sentences = clean.split(/(?<=[.!?])\s+/).filter((s) => s.length > 30)
  if (sentences.length <= maxSentences) return sentences.join(' ')
  const words = clean.toLowerCase().match(/[a-z0-9]{4,}/g) || []
  const freq = new Map<string, number>()
  for (const word of words) freq.set(word, (freq.get(word) || 0) + 1)
  const ranked = sentences
    .map((sentence, index) => {
      const score = (sentence.toLowerCase().match(/[a-z0-9]{4,}/g) || []).reduce(
        (sum, word) => sum + (freq.get(word) || 0),
        0
      )
      return { sentence, index, score }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.index - b.index)
  return ranked.map((item) => item.sentence).join(' ')
}

export function textToMarkdown(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (/^--- Page \d+ ---$/.test(block.split('\n')[0] || '')) {
        const [heading, ...rest] = block.split('\n')
        return `## ${heading.replace(/---/g, '').trim()}\n\n${rest.join('\n').trim()}`
      }
      return block
    })
    .join('\n\n')
}
