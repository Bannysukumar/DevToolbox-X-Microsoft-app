import { PDFDocument, PDFName, degrees, rgb } from '@cantoo/pdf-lib'
import JSZip from 'jszip'
import { loadPdfJs } from './pdfRender'
import { stampAnnotation } from './pdfInspect'
import { base64ToBytes, baseName, bytesToBase64 } from './pdfPages'
import type { PdfInputFile, PdfJobOptions, PdfJobResult, PdfOutputFile } from './pdfEngine'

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

function requireFile(files: PdfInputFile[], label = 'a PDF'): PdfInputFile {
  if (!files[0]) throw new Error(`Select ${label} first`)
  return files[0]
}

async function copySelected(bytes: Uint8Array, indexes: number[], password?: string) {
  if (!indexes.length) throw new Error('No pages matched this filter')
  const source = await loadPdf(bytes, password)
  const out = await PDFDocument.create()
  const pages = await out.copyPages(source, indexes)
  pages.forEach((page) => out.addPage(page))
  return savePdf(out)
}

async function pageTexts(bytes: Uint8Array, password?: string): Promise<string[]> {
  const doc = await loadPdfJs(bytes, password)
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    pages.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
  }
  return pages
}

async function runEngine(action: string, bytes: Uint8Array, password?: string) {
  if (!window.electronAPI?.runPdfEngine) throw new Error('This tool needs the desktop app runtime')
  const result = await window.electronAPI.runPdfEngine({
    action,
    base64: bytesToBase64(bytes),
    password
  })
  if (result.error || !result.base64) throw new Error(result.error || 'PDF engine failed')
  return base64ToBytes(result.base64)
}

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

async function zipOutputs(files: PdfOutputFile[], zipName: string): Promise<PdfOutputFile> {
  const zip = new JSZip()
  for (const file of files) zip.file(file.name, file.bytes)
  return { name: zipName, mime: 'application/zip', bytes: await zip.generateAsync({ type: 'uint8array' }) }
}

export async function runInventoryPdfTool(
  toolId: string,
  files: PdfInputFile[],
  options: PdfJobOptions,
  extras?: { annotationPng?: Uint8Array }
): Promise<PdfJobResult | null> {
  switch (toolId) {
    case 'pdf-annotate': {
      const file = requireFile(files)
      if (!extras?.annotationPng) throw new Error('Draw on the page before saving the annotation')
      return stampAnnotation(file, extras.annotationPng, options)
    }
    case 'pdf-filter-text': {
      const file = requireFile(files)
      const needle = (options.text || '').trim().toLowerCase()
      if (!needle) throw new Error('Enter the text to keep')
      const texts = await pageTexts(file.bytes, options.password)
      const indexes = texts.flatMap((text, index) => (text.toLowerCase().includes(needle) ? [index] : []))
      return {
        files: [{ name: `${baseName(file.name)}-filtered.pdf`, mime: 'application/pdf', bytes: await copySelected(file.bytes, indexes, options.password) }],
        message: `Kept ${indexes.length} page(s)`
      }
    }
    case 'pdf-filter-rotation': {
      const file = requireFile(files)
      const wanted = Number(options.rotate || '0')
      const doc = await loadPdf(file.bytes, options.password)
      const indexes = doc.getPages().flatMap((page, index) => (page.getRotation().angle === wanted ? [index] : []))
      return {
        files: [{ name: `${baseName(file.name)}-rotation.pdf`, mime: 'application/pdf', bytes: await copySelected(file.bytes, indexes, options.password) }],
        message: `Kept ${indexes.length} page(s) rotated ${wanted} degrees`
      }
    }
    case 'pdf-filter-size': {
      const file = requireFile(files)
      const doc = await loadPdf(file.bytes, options.password)
      const first = doc.getPage(0).getSize()
      const indexes = doc.getPages().flatMap((page, index) => {
        const size = page.getSize()
        return Math.abs(size.width - first.width) < 1 && Math.abs(size.height - first.height) < 1 ? [index] : []
      })
      return {
        files: [{ name: `${baseName(file.name)}-size.pdf`, mime: 'application/pdf', bytes: await copySelected(file.bytes, indexes, options.password) }],
        message: `Kept ${indexes.length} page(s) matching ${Math.round(first.width)} x ${Math.round(first.height)}`
      }
    }
    case 'pdf-auto-redact': {
      const file = requireFile(files)
      const needle = (options.text || '').trim()
      if (!needle) throw new Error('Enter the text to redact')
      const pdf = await loadPdfJs(file.bytes, options.password)
      const doc = await loadPdf(file.bytes, options.password)
      let hits = 0
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber)
        const content = await page.getTextContent()
        const target = doc.getPage(pageNumber - 1)
        for (const item of content.items) {
          if (!('str' in item) || !item.str.toLowerCase().includes(needle.toLowerCase())) continue
          const x = item.transform[4]
          const y = item.transform[5]
          const width = Math.max(item.width || 12, 8)
          const height = Math.max(item.height || 10, 8)
          target.drawRectangle({ x, y: y - 2, width, height: height + 4, color: rgb(0, 0, 0) })
          hits++
        }
      }
      if (!hits) throw new Error('No matching text found to redact')
      return {
        files: [{ name: `${baseName(file.name)}-redacted.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }],
        message: `Redacted ${hits} match(es)`
      }
    }
    case 'pdf-split-bookmarks': {
      const file = requireFile(files)
      const pdf = await loadPdfJs(file.bytes, options.password)
      const outline = (await pdf.getOutline()) || []
      const starts: number[] = []
      for (const item of outline) {
        const dest = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest
        if (!dest) continue
        const index = await pdf.getPageIndex(dest[0])
        if (!starts.includes(index)) starts.push(index)
      }
      starts.sort((a, b) => a - b)
      if (!starts.length || starts[0] !== 0) starts.unshift(0)
      const outputs: PdfOutputFile[] = []
      for (let i = 0; i < starts.length; i++) {
        const from = starts[i]
        const to = (starts[i + 1] ?? pdf.numPages) - 1
        const indexes = Array.from({ length: to - from + 1 }, (_, offset) => from + offset)
        outputs.push({
          name: `${baseName(file.name)}-part-${i + 1}.pdf`,
          mime: 'application/pdf',
          bytes: await copySelected(file.bytes, indexes, options.password)
        })
      }
      return {
        files: outputs.length === 1 ? outputs : [await zipOutputs(outputs, `${baseName(file.name)}-bookmarks.zip`)],
        message: outline.length ? `Split into ${outputs.length} bookmark section(s)` : 'No bookmarks found; kept the original PDF'
      }
    }
    case 'pdf-to-xml': {
      const file = requireFile(files)
      const texts = await pageTexts(file.bytes, options.password)
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<pdf name="${xmlEscape(file.name)}">\n${texts
        .map((text, index) => `  <page number="${index + 1}">${xmlEscape(text)}</page>`)
        .join('\n')}\n</pdf>\n`
      return {
        files: [{ name: `${baseName(file.name)}.xml`, mime: 'application/xml', bytes: new TextEncoder().encode(xml) }],
        text: xml
      }
    }
    case 'pdf-check-signature': {
      const file = requireFile(files)
      const raw = new TextDecoder('latin1').decode(file.bytes)
      const doc = await loadPdf(file.bytes, options.password)
      const fields = doc.getForm().getFields().filter((field) => field.constructor.name.toLowerCase().includes('signature'))
      const hasByteRange = /\/ByteRange\s*\[/.test(raw)
      const text = [
        `Signature fields: ${fields.length}`,
        `ByteRange present: ${hasByteRange ? 'yes' : 'no'}`,
        fields.length || hasByteRange ? 'This PDF contains a digital signature structure.' : 'No digital signature found.'
      ].join('\n')
      return { files: [], text, message: fields.length || hasByteRange ? 'Signature found' : 'No signature' }
    }
    case 'pdf-remove-signature': {
      const file = requireFile(files)
      const doc = await loadPdf(file.bytes, options.password)
      const form = doc.getForm()
      const signatures = form.getFields().filter((field) => field.constructor.name.toLowerCase().includes('signature'))
      for (const field of signatures) form.removeField(field)
      doc.catalog.delete(PDFName.of('Perms'))
      return {
        files: [{ name: `${baseName(file.name)}-unsigned.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }],
        message: signatures.length ? `Removed ${signatures.length} signature field(s)` : 'No signature fields were present'
      }
    }
    case 'pdf-remove-restrictions': {
      const file = requireFile(files)
      const bytes = await runEngine('qpdf-decrypt', file.bytes, options.password)
      return {
        files: [{ name: `${baseName(file.name)}-unrestricted.pdf`, mime: 'application/pdf', bytes }],
        message: 'Removed encryption and permission restrictions'
      }
    }
    case 'pdf-fix-size': {
      const file = requireFile(files)
      const targetName = (options.size || 'a4').toLowerCase()
      const target: [number, number] = targetName === 'letter' ? [612, 792] : targetName === 'legal' ? [612, 1008] : [595.28, 841.89]
      const source = await loadPdf(file.bytes, options.password)
      const out = await PDFDocument.create()
      for (const page of source.getPages()) {
        const embedded = await out.embedPage(page)
        const next = out.addPage(target)
        const scale = Math.min(target[0] / embedded.width, target[1] / embedded.height)
        const width = embedded.width * scale
        const height = embedded.height * scale
        next.drawPage(embedded, { x: (target[0] - width) / 2, y: (target[1] - height) / 2, width, height })
      }
      return { files: [{ name: `${baseName(file.name)}-fixed.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-rotate-custom': {
      const file = requireFile(files)
      const angle = Number(options.rotate || '90')
      if (!Number.isFinite(angle)) throw new Error('Enter a rotation angle')
      const doc = await loadPdf(file.bytes, options.password)
      for (const page of doc.getPages()) page.setRotation(degrees((page.getRotation().angle + angle) % 360))
      return { files: [{ name: `${baseName(file.name)}-rotated.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-form-creator': {
      const file = requireFile(files)
      const doc = await loadPdf(file.bytes, options.password)
      const page = doc.getPage(Math.max(0, Number(options.page || '1') - 1))
      const form = doc.getForm()
      const name = (options.text || 'field1').replace(/[^\w.-]+/g, '_') || 'field1'
      const field = form.createTextField(name)
      field.addToPage(page, {
        x: Number(options.x || '72'),
        y: Number(options.y || '700'),
        width: 240,
        height: 24,
        borderWidth: 1
      })
      return {
        files: [{ name: `${baseName(file.name)}-form.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }],
        message: `Added text field ${name}`
      }
    }
    case 'pdf-edit-attachments': {
      const file = requireFile(files)
      const doc = await loadPdf(file.bytes, options.password)
      const attachments = doc.getAttachments()
      const removeName = (options.text || '').trim()
      if (!removeName) {
        return {
          files: [{ name: file.name, mime: 'application/pdf', bytes: file.bytes }],
          text: attachments.map((item) => item.name).join('\n') || 'No attachments',
          message: `${attachments.length} attachment(s)`
        }
      }
      const kept = attachments.filter((item) => item.name !== removeName)
      if (kept.length === attachments.length) throw new Error(`Attachment not found: ${removeName}`)
      const out = await PDFDocument.create()
      const pages = await out.copyPages(doc, doc.getPageIndices())
      pages.forEach((page) => out.addPage(page))
      for (const item of kept) {
        await out.attach(item.data, item.name, { mimeType: item.mimeType || 'application/octet-stream' })
      }
      return {
        files: [{ name: `${baseName(file.name)}-attachments.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }],
        text: kept.map((item) => item.name).join('\n') || 'No attachments left',
        message: `Removed ${removeName}`
      }
    }
    case 'pdf-outline-fonts': {
      const file = requireFile(files)
      const { renderPdfPages } = await import('./pdfRender')
      const pages = await renderPdfPages(file.bytes, { password: options.password, scale: 1.4, mime: 'image/png' })
      const out = await PDFDocument.create()
      for (const page of pages) {
        const png = await out.embedPng(page.bytes)
        const next = out.addPage([page.width, page.height])
        next.drawImage(png, { x: 0, y: 0, width: page.width, height: page.height })
      }
      return {
        files: [{ name: `${baseName(file.name)}-outlined.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }],
        message: 'Rebuilt pages so text is no longer stored as font glyphs'
      }
    }
    default:
      return null
  }
}
