import { PDFDict, PDFDocument, PDFName } from '@cantoo/pdf-lib'
import JSZip from 'jszip'
import { canvasToBytes, loadPdfJs, renderPdfPages } from './pdfRender'
import { baseName } from './pdfPages'
import type { PdfInputFile, PdfJobOptions, PdfJobResult } from './pdfEngine'

export interface TextBox {
  text: string
  x: number
  y: number
}

export function clusterTableRows(items: TextBox[], yTolerance = 4): string[][] {
  const rows: { y: number; cells: TextBox[] }[] = []
  const sorted = [...items].filter((item) => item.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)
  for (const item of sorted) {
    const row = rows.find((candidate) => Math.abs(candidate.y - item.y) <= yTolerance)
    if (row) row.cells.push(item)
    else rows.push({ y: item.y, cells: [item] })
  }
  return rows.map((row) =>
    row.cells
      .sort((a, b) => a.x - b.x)
      .map((cell) => cell.text.trim())
      .filter(Boolean)
  )
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export async function extractGridTables(bytes: Uint8Array, password?: string): Promise<string> {
  const doc = await loadPdfJs(bytes, password)
  const sections: string[] = []
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
    const page = await doc.getPage(pageNumber)
    const content = await page.getTextContent()
    const items: TextBox[] = content.items.flatMap((item) => {
      if (!('str' in item) || !item.str.trim()) return []
      const transform = 'transform' in item ? item.transform : [1, 0, 0, 1, 0, 0]
      return [{ text: item.str, x: Number(transform[4] || 0), y: Number(transform[5] || 0) }]
    })
    const rows = clusterTableRows(items)
    sections.push(`--- Page ${pageNumber} ---`)
    if (!rows.length) sections.push('(no text rows)')
    else sections.push(...rows.map((row) => row.map(csvEscape).join(',')))
  }
  return sections.join('\n')
}

export async function listFormFields(bytes: Uint8Array, password?: string): Promise<string> {
  const doc = await PDFDocument.load(bytes, {
    password: password || undefined,
    ignoreEncryption: false,
    throwOnInvalidObject: false
  })
  const fields = doc.getForm().getFields()
  if (!fields.length) return 'No form fields were found in this PDF.'
  return fields
    .map((field) => {
      const name = field.getName()
      const type = field.constructor.name.replace(/^PDF/, '')
      return `${name}\t${type}`
    })
    .join('\n')
}

export async function listSignatures(bytes: Uint8Array, password?: string): Promise<string> {
  const doc = await PDFDocument.load(bytes, {
    password: password || undefined,
    ignoreEncryption: true,
    throwOnInvalidObject: false
  })
  const lines: string[] = []
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict)) continue
    const type = object.lookup(PDFName.of('Type'))
    const ft = object.lookup(PDFName.of('FT'))
    const byteRange = object.lookup(PDFName.of('ByteRange'))
    const isSignature = String(type) === '/Sig' || String(ft) === '/Sig' || Boolean(byteRange)
    if (!isSignature) continue
    const name = object.lookup(PDFName.of('Name')) || object.lookup(PDFName.of('T'))
    const reason = object.lookup(PDFName.of('Reason'))
    lines.push(
      [
        `object ${ref.objectNumber}`,
        name ? `name=${String(name)}` : '',
        reason ? `reason=${String(reason)}` : '',
        byteRange ? 'byteRange=present' : 'byteRange=missing'
      ]
        .filter(Boolean)
        .join(' ')
    )
  }
  if (!lines.length) return 'No digital signature dictionaries were found in this PDF.'
  return lines.join('\n')
}

async function pageImage(bytes: Uint8Array, password: string | undefined, scale: number) {
  const rendered = await renderPdfPages(bytes, { password, scale, maxPages: 1, mime: 'image/png' })
  const page = rendered[0]
  if (!page) throw new Error('Could not render the first PDF page')
  const image = new Image()
  image.src = page.dataUrl
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = page.width
  canvas.height = page.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.drawImage(image, 0, 0)
  return { canvas, ctx, width: page.width, height: page.height }
}

export async function visualDiffPdfs(left: Uint8Array, right: Uint8Array, password?: string): Promise<PdfJobResult> {
  const a = await pageImage(left, password, 1.2)
  const b = await pageImage(right, password, 1.2)
  const width = Math.max(a.width, b.width)
  const height = Math.max(a.height, b.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  const leftPixels = a.ctx.getImageData(0, 0, a.width, a.height).data
  const rightPixels = b.ctx.getImageData(0, 0, b.width, b.height).data
  const diff = ctx.createImageData(width, height)
  let changed = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      const leftIndex = y < a.height && x < a.width ? (y * a.width + x) * 4 : -1
      const rightIndex = y < b.height && x < b.width ? (y * b.width + x) * 4 : -1
      const lr = leftIndex >= 0 ? leftPixels[leftIndex] : 255
      const lg = leftIndex >= 0 ? leftPixels[leftIndex + 1] : 255
      const lb = leftIndex >= 0 ? leftPixels[leftIndex + 2] : 255
      const rr = rightIndex >= 0 ? rightPixels[rightIndex] : 255
      const rg = rightIndex >= 0 ? rightPixels[rightIndex + 1] : 255
      const rb = rightIndex >= 0 ? rightPixels[rightIndex + 2] : 255
      const delta = Math.abs(lr - rr) + Math.abs(lg - rg) + Math.abs(lb - rb)
      if (delta > 36) {
        changed++
        diff.data[index] = 220
        diff.data[index + 1] = 38
        diff.data[index + 2] = 38
        diff.data[index + 3] = 255
      } else {
        diff.data[index] = Math.round((lr + rr) / 2)
        diff.data[index + 1] = Math.round((lg + rg) / 2)
        diff.data[index + 2] = Math.round((lb + rb) / 2)
        diff.data[index + 3] = 255
      }
    }
  }
  ctx.putImageData(diff, 0, 0)
  const png = await canvasToBytes(canvas, 'image/png')
  const total = width * height
  const percent = total ? ((changed / total) * 100).toFixed(2) : '0.00'
  return {
    files: [{ name: 'pdf-visual-diff.png', mime: 'image/png', bytes: png }],
    previews: [canvas.toDataURL('image/png')],
    text: `Compared the first page of both PDFs.\nChanged pixels: ${changed} of ${total} (${percent}%).`,
    message: `${percent}% of the first page differs`
  }
}

export async function exportThumbnails(file: PdfInputFile, password?: string): Promise<PdfJobResult> {
  const pages = await renderPdfPages(file.bytes, { password, scale: 0.35, maxPages: 24, mime: 'image/png' })
  const zip = new JSZip()
  pages.forEach((page, index) => {
    zip.file(`page-${String(index + 1).padStart(2, '0')}.png`, page.bytes)
  })
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return {
    files: [{ name: `${baseName(file.name)}-thumbnails.zip`, mime: 'application/zip', bytes }],
    previews: pages.slice(0, 4).map((page) => page.dataUrl),
    message: `Exported ${pages.length} page thumbnail(s)`
  }
}

export async function stampAnnotation(
  file: PdfInputFile,
  annotationPng: Uint8Array,
  options: PdfJobOptions
): Promise<PdfJobResult> {
  const doc = await PDFDocument.load(file.bytes, {
    password: options.password || undefined,
    ignoreEncryption: false,
    throwOnInvalidObject: false
  })
  const image = await doc.embedPng(annotationPng)
  const pageIndex = Math.max(0, Number(options.page || '1') - 1)
  const page = doc.getPage(Math.min(pageIndex, doc.getPageCount() - 1))
  const { width, height } = page.getSize()
  page.drawImage(image, { x: 0, y: 0, width, height })
  return {
    files: [{ name: `${baseName(file.name)}-annotated.pdf`, mime: 'application/pdf', bytes: await doc.save({ useObjectStreams: true }) }]
  }
}
