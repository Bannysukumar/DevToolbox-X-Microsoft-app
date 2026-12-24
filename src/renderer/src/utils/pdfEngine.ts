import { PDFDocument, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib'
import { Document, Packer, Paragraph, TextRun } from 'docx'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import PptxGenJS from 'pptxgenjs'
import * as XLSX from 'xlsx'
import { canvasToBytes, extractPdfText, renderPdfPages, summarizeText, textToMarkdown } from './pdfRender'
import { runExtraPdfTool } from './pdfExtra'
import { runUpstreamPdfTool } from './pdfUpstream'
import { runInventoryPdfTool } from './pdfInventory'
import { tiffToPdf } from './pdfFormats'
import { base64ToBytes, baseName, bytesToBase64, parsePageOrder, parsePageSelection } from './pdfPages'

export interface PdfInputFile {
  name: string
  type: string
  bytes: Uint8Array
}

export interface PdfJobOptions {
  pages?: string
  order?: string
  rotate?: string
  password?: string
  newPassword?: string
  text?: string
  page?: string
  x?: string
  y?: string
  size?: string
  opacity?: string
  quality?: string
  margins?: string
  html?: string
  url?: string
  fields?: string
  redact?: string
}

export interface PdfOutputFile {
  name: string
  mime: string
  bytes: Uint8Array
}

export interface PdfJobResult {
  files: PdfOutputFile[]
  text?: string
  previews?: string[]
  message?: string
}

async function loadPdf(bytes: Uint8Array, password?: string) {
  return PDFDocument.load(bytes, {
    password: password || undefined,
    ignoreEncryption: false,
    throwOnInvalidObject: false
  })
}

async function savePdf(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save({ useObjectStreams: true })
}

async function copyPages(sourceBytes: Uint8Array, indexes: number[], password?: string) {
  const source = await loadPdf(sourceBytes, password)
  const out = await PDFDocument.create()
  const pages = await out.copyPages(source, indexes)
  pages.forEach((page) => out.addPage(page))
  return savePdf(out)
}

async function htmlToPdfBytes(html: string): Promise<Uint8Array> {
  if (!window.electronAPI?.htmlToPdf) {
    throw new Error('HTML to PDF needs the desktop app runtime')
  }
  const result = await window.electronAPI.htmlToPdf(html)
  if (result.error || !result.base64) throw new Error(result.error || 'HTML to PDF failed')
  return base64ToBytes(result.base64)
}

function detectImageKind(file: PdfInputFile): 'png' | 'jpg' {
  const bytes = file.bytes
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (file.type.includes('png') || file.name.toLowerCase().endsWith('.png')) return 'png'
  return 'jpg'
}

async function imageBytesToPng(bytes: Uint8Array): Promise<Uint8Array> {
  const copy = bytes.slice()
  const blob = new Blob([copy])
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  return canvasToBytes(canvas, 'image/png')
}

async function imagesToPdf(files: PdfInputFile[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (const file of files) {
    const kind = detectImageKind(file)
    try {
      const image = kind === 'png' ? await doc.embedPng(file.bytes) : await doc.embedJpg(file.bytes)
      const page = doc.addPage([image.width, image.height])
      page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
    } catch {
      if (/\.tiff?$/i.test(file.name) || file.type.includes('tiff')) {
        const tiffPdf = await PDFDocument.load(await tiffToPdf(file.bytes))
        const pages = await doc.copyPages(tiffPdf, tiffPdf.getPageIndices())
        pages.forEach((page) => doc.addPage(page))
        continue
      }
      const pngBytes = await imageBytesToPng(file.bytes)
      const image = await doc.embedPng(pngBytes)
      const page = doc.addPage([image.width, image.height])
      page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
    }
  }
  return savePdf(doc)
}

async function zipFiles(files: PdfOutputFile[], zipName: string): Promise<PdfOutputFile> {
  const zip = new JSZip()
  for (const file of files) zip.file(file.name, file.bytes)
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return { name: zipName, mime: 'application/zip', bytes }
}

async function officeTextFromPptx(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  const slides = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const texts: string[] = []
  for (const slide of slides) {
    const xml = await zip.files[slide].async('string')
    const text = xml.replace(/<a:t[^>]*>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    texts.push(text)
  }
  return texts.map((text, i) => `<h2>Slide ${i + 1}</h2><p>${escapeHtml(text || '(empty slide)')}</p>`).join('')
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function requireFile(files: PdfInputFile[], label = 'a file'): PdfInputFile {
  if (!files[0]) throw new Error(`Select ${label} first`)
  return files[0]
}

export async function runPdfTool(
  toolId: string,
  files: PdfInputFile[],
  options: PdfJobOptions,
  extras?: { signaturePng?: Uint8Array; annotationPng?: Uint8Array; scans?: PdfInputFile[] }
): Promise<PdfJobResult> {
  switch (toolId) {
    case 'pdf-merge': {
      if (files.length < 2) throw new Error('Select at least two PDF files')
      const out = await PDFDocument.create()
      for (const file of files) {
        const src = await loadPdf(file.bytes, options.password)
        const pages = await out.copyPages(src, src.getPageIndices())
        pages.forEach((page) => out.addPage(page))
      }
      return { files: [{ name: 'merged.pdf', mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-split': {
      const file = requireFile(files, 'a PDF')
      const src = await loadPdf(file.bytes, options.password)
      const indexes = parsePageSelection(options.pages || '', src.getPageCount())
      if (!indexes.length) throw new Error('No matching pages')
      if ((options.order || 'extract') === 'separate') {
        const parts: PdfOutputFile[] = []
        for (const index of indexes) {
          parts.push({
            name: `${baseName(file.name)}-page-${index + 1}.pdf`,
            mime: 'application/pdf',
            bytes: await copyPages(file.bytes, [index], options.password)
          })
        }
        return { files: [await zipFiles(parts, `${baseName(file.name)}-split.zip`)] }
      }
      return {
        files: [{ name: `${baseName(file.name)}-extract.pdf`, mime: 'application/pdf', bytes: await copyPages(file.bytes, indexes, options.password) }]
      }
    }
    case 'pdf-compress': {
      const file = requireFile(files, 'a PDF')
      const quality = Math.min(0.9, Math.max(0.4, Number(options.quality || '0.62')))
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.25, mime: 'image/jpeg', quality })
      const doc = await PDFDocument.create()
      for (const pageImage of rendered) {
        const image = await doc.embedJpg(pageImage.bytes)
        const page = doc.addPage([pageImage.width, pageImage.height])
        page.drawImage(image, { x: 0, y: 0, width: pageImage.width, height: pageImage.height })
      }
      const bytes = await savePdf(doc)
      return {
        files: [{ name: `${baseName(file.name)}-compressed.pdf`, mime: 'application/pdf', bytes }],
        message: `Compressed from ${file.bytes.length} to ${bytes.length} bytes`
      }
    }
    case 'pdf-rotate': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const delta = Number(options.rotate || '90')
      const indexes = parsePageSelection(options.pages || '', doc.getPageCount())
      for (const index of indexes) {
        const page = doc.getPage(index)
        page.setRotation(degrees((page.getRotation().angle + delta) % 360))
      }
      return { files: [{ name: `${baseName(file.name)}-rotated.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-organize': {
      const file = requireFile(files, 'a PDF')
      const src = await loadPdf(file.bytes, options.password)
      const order = parsePageOrder(options.order || options.pages || '', src.getPageCount())
      if (!order.length) throw new Error('Enter a page order such as 3,1,2')
      return { files: [{ name: `${baseName(file.name)}-organized.pdf`, mime: 'application/pdf', bytes: await copyPages(file.bytes, order, options.password) }] }
    }
    case 'pdf-crop': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const margin = Math.max(0, Number(options.margins || '36'))
      for (const page of doc.getPages()) {
        const { width, height } = page.getSize()
        page.setCropBox(margin, margin, Math.max(10, width - margin * 2), Math.max(10, height - margin * 2))
      }
      return { files: [{ name: `${baseName(file.name)}-cropped.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-watermark': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const font = await doc.embedFont(StandardFonts.HelveticaBold)
      const text = options.text || 'CONFIDENTIAL'
      const opacity = Math.min(1, Math.max(0.08, Number(options.opacity || '0.18')))
      const size = Math.max(12, Number(options.size || '48'))
      for (const page of doc.getPages()) {
        const { width, height } = page.getSize()
        page.drawText(text, {
          x: width / 2 - (text.length * size) / 4,
          y: height / 2,
          size,
          font,
          color: rgb(0.7, 0.1, 0.1),
          opacity,
          rotate: degrees(32)
        })
      }
      return { files: [{ name: `${baseName(file.name)}-watermarked.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-page-numbers': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const total = doc.getPageCount()
      doc.getPages().forEach((page, index) => {
        const { width } = page.getSize()
        const label = `${index + 1} / ${total}`
        page.drawText(label, { x: width / 2 - 16, y: 24, size: 11, font, color: rgb(0.2, 0.2, 0.2) })
      })
      return { files: [{ name: `${baseName(file.name)}-numbered.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-edit': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const pageIndex = Math.max(0, Number(options.page || '1') - 1)
      const page = doc.getPage(Math.min(pageIndex, doc.getPageCount() - 1))
      page.drawText(options.text || 'Edited with DevToolbox X', {
        x: Number(options.x || '72'),
        y: Number(options.y || '72'),
        size: Number(options.size || '14'),
        font,
        color: rgb(0.05, 0.05, 0.05)
      })
      return { files: [{ name: `${baseName(file.name)}-edited.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-sign': {
      const file = requireFile(files, 'a PDF')
      if (!extras?.signaturePng) throw new Error('Draw a signature first')
      const doc = await loadPdf(file.bytes, options.password)
      const image = await doc.embedPng(extras.signaturePng)
      const pageIndex = Math.max(0, Number(options.page || '1') - 1)
      const page = doc.getPage(Math.min(pageIndex, doc.getPageCount() - 1))
      const width = 180
      const height = (image.height / image.width) * width
      page.drawImage(image, {
        x: Number(options.x || '72'),
        y: Number(options.y || '72'),
        width,
        height
      })
      return { files: [{ name: `${baseName(file.name)}-signed.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-unlock': {
      const file = requireFile(files, 'a PDF')
      if (!options.password) throw new Error('Enter the current PDF password')
      const doc = await loadPdf(file.bytes, options.password)
      return { files: [{ name: `${baseName(file.name)}-unlocked.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-protect': {
      const file = requireFile(files, 'a PDF')
      if (!options.newPassword) throw new Error('Enter a password to protect this PDF')
      const doc = await loadPdf(file.bytes, options.password)
      doc.encrypt({ userPassword: options.newPassword, ownerPassword: options.newPassword })
      return { files: [{ name: `${baseName(file.name)}-protected.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-repair': {
      const file = requireFile(files, 'a PDF')
      const src = await PDFDocument.load(file.bytes, {
        password: options.password || undefined,
        ignoreEncryption: Boolean(!options.password),
        throwOnInvalidObject: false
      })
      const out = await PDFDocument.create()
      const pages = await out.copyPages(src, src.getPageIndices())
      pages.forEach((page) => out.addPage(page))
      return { files: [{ name: `${baseName(file.name)}-repaired.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-to-pdfa': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      doc.convertToPDFA({ conformance: '2B' })
      return {
        files: [{ name: `${baseName(file.name)}-pdfa.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }],
        message: 'Wrote PDF/A-2B metadata and structure. Validate with a PDF/A checker if you need certified compliance.'
      }
    }
    case 'jpg-to-pdf':
    case 'pdf-scan': {
      const images = [...files, ...(extras?.scans || [])].filter((file) => /image\/(jpeg|jpg|png|webp|bmp|gif|tiff)/i.test(file.type) || /\.(jpe?g|png|webp|bmp|gif|tiff?)$/i.test(file.name))
      if (!images.length) throw new Error('Add JPG, PNG, WebP, BMP, GIF, or TIFF images, or capture a scan')
      return { files: [{ name: 'scan.pdf', mime: 'application/pdf', bytes: await imagesToPdf(images) }] }
    }
    case 'pdf-to-jpg': {
      const file = requireFile(files, 'a PDF')
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.8, mime: 'image/jpeg', quality: 0.9 })
      const images = rendered.map((page, index) => ({
        name: `${baseName(file.name)}-page-${index + 1}.jpg`,
        mime: 'image/jpeg',
        bytes: page.bytes
      }))
      return {
        files: images.length === 1 ? images : [await zipFiles(images, `${baseName(file.name)}-jpg.zip`)],
        previews: rendered.slice(0, 6).map((page) => page.dataUrl)
      }
    }
    case 'pdf-redact': {
      const file = requireFile(files, 'a PDF')
      const [x, y, w, h] = (options.redact || '10,10,40,8').split(',').map((n) => Number(n.trim()))
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.6, mime: 'image/png' })
      const pageNumber = Math.max(1, Number(options.page || '1'))
      const doc = await PDFDocument.create()
      for (let i = 0; i < rendered.length; i++) {
        const pageImage = rendered[i]
        const canvas = document.createElement('canvas')
        canvas.width = pageImage.width
        canvas.height = pageImage.height
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas is unavailable')
        const img = new Image()
        img.src = pageImage.dataUrl
        await img.decode()
        ctx.drawImage(img, 0, 0)
        if (i === pageNumber - 1) {
          ctx.fillStyle = '#000'
          ctx.fillRect((x / 100) * canvas.width, (y / 100) * canvas.height, (w / 100) * canvas.width, (h / 100) * canvas.height)
        }
        const embedded = await doc.embedPng(await canvasToBytes(canvas, 'image/png'))
        const page = doc.addPage([pageImage.width, pageImage.height])
        page.drawImage(embedded, { x: 0, y: 0, width: pageImage.width, height: pageImage.height })
      }
      return {
        files: [{ name: `${baseName(file.name)}-redacted.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }],
        message: 'The selected page was rasterized so the covered content is removed from the output PDF.'
      }
    }
    case 'pdf-forms': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const form = doc.getForm()
      const fields = form.getFields()
      if (!options.fields) {
        const listing = fields.map((field) => `${field.getName()} (${field.constructor.name.replace('PDF', '')})`).join('\n') || 'No form fields found'
        return { files: [], text: listing, message: 'Enter field values as name=value lines, then run again to fill the form.' }
      }
      for (const line of options.fields.split('\n')) {
        const idx = line.indexOf('=')
        if (idx < 1) continue
        const name = line.slice(0, idx).trim()
        const value = line.slice(idx + 1).trim()
        try {
          form.getTextField(name).setText(value)
        } catch {
          try {
            if (/^(true|yes|1|on)$/i.test(value)) form.getCheckBox(name).check()
            else form.getCheckBox(name).uncheck()
          } catch {
            // skip unknown field types
          }
        }
      }
      form.updateFieldAppearances()
      return { files: [{ name: `${baseName(file.name)}-filled.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-to-word': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      const doc = new Document({
        sections: [{
          children: text.split('\n').map((line) => new Paragraph({ children: [new TextRun(line || ' ')] }))
        }]
      })
      const blob = await Packer.toBlob(doc)
      return { files: [{ name: `${baseName(file.name)}.docx`, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', bytes: new Uint8Array(await blob.arrayBuffer()) }], text }
    }
    case 'pdf-to-excel': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      const rows = text.split('\n').map((line) => [line])
      const sheet = XLSX.utils.aoa_to_sheet(rows)
      const book = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book, sheet, 'PDF')
      const out = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
      return { files: [{ name: `${baseName(file.name)}.xlsx`, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: new Uint8Array(out) }], text }
    }
    case 'pdf-to-powerpoint': {
      const file = requireFile(files, 'a PDF')
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.4, mime: 'image/jpeg', quality: 0.86 })
      const pptx = new PptxGenJS()
      for (const page of rendered) {
        const slide = pptx.addSlide()
        slide.addImage({ data: page.dataUrl, x: 0, y: 0, w: '100%', h: '100%' })
      }
      const blob = (await pptx.write({ outputType: 'blob' })) as Blob
      return { files: [{ name: `${baseName(file.name)}.pptx`, mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', bytes: new Uint8Array(await blob.arrayBuffer()) }] }
    }
    case 'word-to-pdf': {
      const file = requireFile(files, 'a Word document')
      const copy = file.bytes.slice()
      const result = await mammoth.convertToHtml({ arrayBuffer: copy.buffer })
      return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await htmlToPdfBytes(result.value) }] }
    }
    case 'excel-to-pdf': {
      const file = requireFile(files, 'an Excel file')
      const book = XLSX.read(file.bytes, { type: 'array' })
      const html = book.SheetNames.map((name) => `<h2>${escapeHtml(name)}</h2>${XLSX.utils.sheet_to_html(book.Sheets[name])}`).join('')
      return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await htmlToPdfBytes(html) }] }
    }
    case 'powerpoint-to-pdf': {
      const file = requireFile(files, 'a PowerPoint file')
      const html = await officeTextFromPptx(file.bytes)
      return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await htmlToPdfBytes(html) }] }
    }
    case 'html-to-pdf': {
      let html = options.html || ''
      if (options.url) {
        if (!window.electronAPI?.httpRequest) throw new Error('Fetching a URL needs the desktop app')
        const response = await window.electronAPI.httpRequest({ method: 'GET', url: options.url, timeoutMs: 20000 })
        if (!response.ok) throw new Error(response.error || `Request failed (${response.status})`)
        html = response.body
      }
      if (!html.trim()) throw new Error('Paste HTML or enter a URL')
      return { files: [{ name: 'webpage.pdf', mime: 'application/pdf', bytes: await htmlToPdfBytes(html) }] }
    }
    case 'pdf-ocr': {
      const file = requireFile(files, 'a PDF')
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.7, mime: 'image/png' })
      if (window.electronAPI?.runPdfEngine) {
        try {
          const merged = await PDFDocument.create()
          const texts: string[] = []
          for (const pageImage of rendered) {
            const ocrPdf = await window.electronAPI.runPdfEngine({
              action: 'tesseract-pdf',
              base64: bytesToBase64(pageImage.bytes),
              filename: 'page.png'
            })
            if (ocrPdf.error || !ocrPdf.base64) throw new Error(ocrPdf.error || 'Bundled Tesseract OCR failed')
            const pageDoc = await PDFDocument.load(base64ToBytes(ocrPdf.base64), { throwOnInvalidObject: false })
            const pages = await merged.copyPages(pageDoc, pageDoc.getPageIndices())
            pages.forEach((page) => merged.addPage(page))
          }
          const bytes = await savePdf(merged)
          return {
            files: [{ name: `${baseName(file.name)}-ocr.pdf`, mime: 'application/pdf', bytes }],
            text: await extractPdfText(bytes)
          }
        } catch {
          // Fall back to the in-app tesseract.js engine.
        }
      }
      const { createWorker } = await import('tesseract.js')
      const assetBase = new URL('./tesseract/', window.location.href).href.replace(/\/$/, '')
      const worker = await createWorker('eng', 1, {
        workerPath: `${assetBase}/worker.min.js`,
        corePath: assetBase,
        langPath: assetBase,
        workerBlobURL: false,
        gzip: true
      })
      const texts: string[] = []
      const doc = await PDFDocument.create()
      const font = await doc.embedFont(StandardFonts.Helvetica)
      try {
        for (const pageImage of rendered) {
          const result = await worker.recognize(pageImage.dataUrl)
          texts.push(result.data.text)
          const image = await doc.embedPng(pageImage.bytes)
          const page = doc.addPage([pageImage.width, pageImage.height])
          page.drawImage(image, { x: 0, y: 0, width: pageImage.width, height: pageImage.height })
          const lines = result.data.text.split('\n').filter(Boolean).slice(0, 40)
          lines.forEach((line, index) => {
            page.drawText(line.slice(0, 120), {
              x: 24,
              y: pageImage.height - 36 - index * 12,
              size: 8,
              font,
              color: rgb(1, 1, 1),
              opacity: 0.01
            })
          })
        }
      } finally {
        await worker.terminate()
      }
      return {
        files: [{ name: `${baseName(file.name)}-ocr.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }],
        text: texts.join('\n\n')
      }
    }
    case 'pdf-compare': {
      if (files.length < 2) throw new Error('Select two PDF files')
      const left = await renderPdfPages(files[0].bytes, { password: options.password, scale: 1.1, maxPages: 1 })
      const right = await renderPdfPages(files[1].bytes, { password: options.password, scale: 1.1, maxPages: 1 })
      const leftText = await extractPdfText(files[0].bytes, options.password)
      const rightText = await extractPdfText(files[1].bytes, options.password)
      return {
        files: [],
        previews: [left[0]?.dataUrl, right[0]?.dataUrl].filter(Boolean) as string[],
        text: `FILE A\n${leftText}\n\nFILE B\n${rightText}`
      }
    }
    case 'pdf-summarize': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      return { files: [], text: summarizeText(text) }
    }
    case 'pdf-translate':
    case 'pdf-to-markdown': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      const markdown = textToMarkdown(text)
      if (toolId === 'pdf-to-markdown') {
        return {
          files: [{ name: `${baseName(file.name)}.md`, mime: 'text/markdown', bytes: new TextEncoder().encode(markdown) }],
          text: markdown
        }
      }
      return {
        files: [],
        text,
        message: 'Extracted PDF text is ready to copy into your translator. Files stay on this device.'
      }
    }
    default: {
      const extra = await runExtraPdfTool(toolId, files, options)
      if (extra) return extra
      const upstream = await runUpstreamPdfTool(toolId, files, options)
      if (upstream) return upstream
      const inventory = await runInventoryPdfTool(toolId, files, options, extras)
      if (inventory) return inventory
      throw new Error(`Unsupported PDF tool: ${toolId}`)
    }
  }
}
