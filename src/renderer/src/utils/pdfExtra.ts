import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib'
import JSZip from 'jszip'
import { canvasToBytes, extractPdfImages, extractPdfText, renderPdfPages } from './pdfRender'
import { base64ToBytes, baseName, parsePageSelection } from './pdfPages'
import type { PdfInputFile, PdfJobOptions, PdfJobResult, PdfOutputFile } from './pdfEngine'

const PAGE_SIZES: Record<string, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  legal: [612, 1008]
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

function requireFile(files: PdfInputFile[], label = 'a file'): PdfInputFile {
  if (!files[0]) throw new Error(`Select ${label} first`)
  return files[0]
}

async function zipFiles(files: PdfOutputFile[], zipName: string): Promise<PdfOutputFile> {
  const zip = new JSZip()
  for (const file of files) zip.file(file.name, file.bytes)
  return { name: zipName, mime: 'application/zip', bytes: await zip.generateAsync({ type: 'uint8array' }) }
}

async function htmlToPdfBytes(html: string): Promise<Uint8Array> {
  if (!window.electronAPI?.htmlToPdf) throw new Error('HTML to PDF needs the desktop app runtime')
  const result = await window.electronAPI.htmlToPdf(html)
  if (result.error || !result.base64) throw new Error(result.error || 'HTML to PDF failed')
  return base64ToBytes(result.base64)
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function markdownToHtml(markdown: string): string {
  return markdown
    .split(/\n{2,}/)
    .map((block) => {
      const line = block.trim()
      if (!line) return ''
      if (line.startsWith('### ')) return `<h3>${escapeHtml(line.slice(4))}</h3>`
      if (line.startsWith('## ')) return `<h2>${escapeHtml(line.slice(3))}</h2>`
      if (line.startsWith('# ')) return `<h1>${escapeHtml(line.slice(2))}</h1>`
      return `<p>${escapeHtml(line).replace(/\n/g, '<br>')}</p>`
    })
    .join('')
}

async function imagesFromPdf(
  bytes: Uint8Array,
  options: PdfJobOptions,
  transform?: (data: ImageData) => void,
  mime: 'image/jpeg' | 'image/png' = 'image/jpeg'
) {
  const rendered = await renderPdfPages(bytes, { password: options.password, scale: 1.4, mime, quality: 0.86 })
  if (!transform) return rendered
  const next = []
  for (const page of rendered) {
    const canvas = document.createElement('canvas')
    canvas.width = page.width
    canvas.height = page.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')
    const img = new Image()
    img.src = page.dataUrl
    await img.decode()
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    transform(data)
    ctx.putImageData(data, 0, 0)
    next.push({
      dataUrl: canvas.toDataURL(mime, 0.86),
      width: canvas.width,
      height: canvas.height,
      bytes: await canvasToBytes(canvas, mime, 0.86)
    })
  }
  return next
}

async function rebuildFromImages(
  pages: { width: number; height: number; bytes: Uint8Array }[],
  mime: 'image/jpeg' | 'image/png'
) {
  const doc = await PDFDocument.create()
  for (const pageImage of pages) {
    const image = mime === 'image/png' ? await doc.embedPng(pageImage.bytes) : await doc.embedJpg(pageImage.bytes)
    const page = doc.addPage([pageImage.width, pageImage.height])
    page.drawImage(image, { x: 0, y: 0, width: pageImage.width, height: pageImage.height })
  }
  return savePdf(doc)
}

function grayscale(data: ImageData) {
  for (let i = 0; i < data.data.length; i += 4) {
    const value = Math.round(data.data[i] * 0.299 + data.data[i + 1] * 0.587 + data.data[i + 2] * 0.114)
    data.data[i] = value
    data.data[i + 1] = value
    data.data[i + 2] = value
  }
}

function invert(data: ImageData) {
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i] = 255 - data.data[i]
    data.data[i + 1] = 255 - data.data[i + 1]
    data.data[i + 2] = 255 - data.data[i + 2]
  }
}

function scannerLook(data: ImageData) {
  grayscale(data)
  for (let i = 0; i < data.data.length; i += 4) {
    const contrasted = Math.max(0, Math.min(255, (data.data[i] - 128) * 1.25 + 128))
    data.data[i] = contrasted
    data.data[i + 1] = contrasted
    data.data[i + 2] = contrasted
  }
}

async function pageIsBlank(bytes: Uint8Array, password?: string): Promise<boolean[]> {
  const rendered = await renderPdfPages(bytes, { password, scale: 0.35, mime: 'image/jpeg', quality: 0.5 })
  const flags: boolean[] = []
  for (const page of rendered) {
    const canvas = document.createElement('canvas')
    canvas.width = page.width
    canvas.height = page.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')
    const img = new Image()
    img.src = page.dataUrl
    await img.decode()
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let ink = 0
    for (let i = 0; i < data.length; i += 16) {
      if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) ink++
    }
    flags.push(ink < 8)
  }
  return flags
}

async function composeSheets(
  sourceBytes: Uint8Array,
  order: number[],
  perSheet: number,
  password?: string
) {
  const rendered = await renderPdfPages(sourceBytes, { password, scale: 1.2, mime: 'image/jpeg', quality: 0.86 })
  const cols = perSheet === 4 ? 2 : perSheet === 2 ? 2 : 1
  const rows = perSheet === 4 ? 2 : 1
  const sheetW = perSheet === 1 ? 842 : 842
  const sheetH = perSheet === 1 ? 595 : 595
  const doc = await PDFDocument.create()
  for (let i = 0; i < order.length; i += perSheet) {
    const canvas = document.createElement('canvas')
    canvas.width = sheetW
    canvas.height = sheetH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, sheetW, sheetH)
    const cellW = sheetW / cols
    const cellH = sheetH / rows
    for (let slot = 0; slot < perSheet; slot++) {
      const pageIndex = order[i + slot]
      if (pageIndex == null || pageIndex < 0 || !rendered[pageIndex]) continue
      const img = new Image()
      img.src = rendered[pageIndex].dataUrl
      await img.decode()
      const col = slot % cols
      const row = Math.floor(slot / cols)
      const scale = Math.min((cellW - 16) / img.width, (cellH - 16) / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, col * cellW + (cellW - w) / 2, row * cellH + (cellH - h) / 2, w, h)
    }
    const image = await doc.embedJpg(await canvasToBytes(canvas, 'image/jpeg', 0.86))
    const page = doc.addPage([sheetW, sheetH])
    page.drawImage(image, { x: 0, y: 0, width: sheetW, height: sheetH })
  }
  return savePdf(doc)
}

function bookletOrder(pageCount: number): number[] {
  const total = Math.ceil(pageCount / 4) * 4
  const order: number[] = []
  for (let i = 0; i < total / 2; i += 2) {
    order.push(total - 1 - i, i, i + 1, total - 2 - i)
  }
  return order.map((index) => (index < pageCount ? index : -1))
}

export async function runExtraPdfTool(
  toolId: string,
  files: PdfInputFile[],
  options: PdfJobOptions
): Promise<PdfJobResult | null> {
  switch (toolId) {
    case 'pdf-view': {
      const file = requireFile(files, 'a PDF')
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.15, maxPages: 12 })
      const text = await extractPdfText(file.bytes, options.password)
      return {
        files: [],
        previews: rendered.map((page) => page.dataUrl),
        text,
        message: `Showing ${rendered.length} page preview(s)`
      }
    }
    case 'pdf-extract-pages': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const indexes = parsePageSelection(options.pages || '', doc.getPageCount())
      if (!indexes.length) throw new Error('Enter pages to extract, such as 1-3,5')
      return { files: [{ name: `${baseName(file.name)}-extract.pdf`, mime: 'application/pdf', bytes: await copyPages(file.bytes, indexes, options.password) }] }
    }
    case 'pdf-remove-pages': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const remove = new Set(parsePageSelection(options.pages || '', doc.getPageCount()))
      if (!remove.size) throw new Error('Enter pages to remove, such as 2,4-5')
      const keep = doc.getPageIndices().filter((index) => !remove.has(index))
      if (!keep.length) throw new Error('At least one page must remain')
      return { files: [{ name: `${baseName(file.name)}-trimmed.pdf`, mime: 'application/pdf', bytes: await copyPages(file.bytes, keep, options.password) }] }
    }
    case 'pdf-reverse': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      return { files: [{ name: `${baseName(file.name)}-reversed.pdf`, mime: 'application/pdf', bytes: await copyPages(file.bytes, [...doc.getPageIndices()].reverse(), options.password) }] }
    }
    case 'pdf-blank-page': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const after = Math.max(0, Math.min(doc.getPageCount(), Number(options.page || String(doc.getPageCount()))))
      const { width, height } = doc.getPage(Math.max(0, after - 1) || 0).getSize()
      doc.insertPage(after, [width, height])
      return { files: [{ name: `${baseName(file.name)}-blank.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-duplicate': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const indexes = parsePageSelection(options.pages || '', doc.getPageCount())
      const copies = await doc.copyPages(doc, indexes)
      copies.forEach((page) => doc.addPage(page))
      return { files: [{ name: `${baseName(file.name)}-duplicated.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-alternate-merge': {
      if (files.length < 2) throw new Error('Select two PDF files')
      const left = await loadPdf(files[0].bytes, options.password)
      const right = await loadPdf(files[1].bytes, options.password)
      const out = await PDFDocument.create()
      const max = Math.max(left.getPageCount(), right.getPageCount())
      for (let i = 0; i < max; i++) {
        if (i < left.getPageCount()) {
          const [page] = await out.copyPages(left, [i])
          out.addPage(page)
        }
        if (i < right.getPageCount()) {
          const [page] = await out.copyPages(right, [i])
          out.addPage(page)
        }
      }
      return { files: [{ name: 'alternated.pdf', mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-nup': {
      const file = requireFile(files, 'a PDF')
      const perSheet = Number(options.size || '2') === 4 ? 4 : 2
      const doc = await loadPdf(file.bytes, options.password)
      return {
        files: [{ name: `${baseName(file.name)}-${perSheet}up.pdf`, mime: 'application/pdf', bytes: await composeSheets(file.bytes, doc.getPageIndices(), perSheet, options.password) }]
      }
    }
    case 'pdf-booklet': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      return {
        files: [{ name: `${baseName(file.name)}-booklet.pdf`, mime: 'application/pdf', bytes: await composeSheets(file.bytes, bookletOrder(doc.getPageCount()), 2, options.password) }]
      }
    }
    case 'pdf-single-page': {
      const file = requireFile(files, 'a PDF')
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.15, mime: 'image/jpeg', quality: 0.86 })
      const width = Math.max(...rendered.map((page) => page.width))
      const height = rendered.reduce((sum, page) => sum + page.height, 0)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas is unavailable')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, width, height)
      let y = 0
      for (const page of rendered) {
        const img = new Image()
        img.src = page.dataUrl
        await img.decode()
        ctx.drawImage(img, 0, y)
        y += page.height
      }
      const doc = await PDFDocument.create()
      const image = await doc.embedJpg(await canvasToBytes(canvas, 'image/jpeg', 0.86))
      const page = doc.addPage([width, height])
      page.drawImage(image, { x: 0, y: 0, width, height })
      return { files: [{ name: `${baseName(file.name)}-single.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-extract-images': {
      const file = requireFile(files, 'a PDF')
      const images = await extractPdfImages(file.bytes, options.password)
      if (!images.length) throw new Error('No embedded images were found in this PDF')
      const packed = images.map((image) => ({ name: image.name, mime: 'image/png', bytes: image.bytes }))
      return { files: packed.length === 1 ? packed : [await zipFiles(packed, `${baseName(file.name)}-images.zip`)] }
    }
    case 'pdf-remove-blank': {
      const file = requireFile(files, 'a PDF')
      const flags = await pageIsBlank(file.bytes, options.password)
      const keep = flags.map((blank, index) => (blank ? -1 : index)).filter((index) => index >= 0)
      if (!keep.length) throw new Error('Every page looked blank')
      return {
        files: [{ name: `${baseName(file.name)}-noblank.pdf`, mime: 'application/pdf', bytes: await copyPages(file.bytes, keep, options.password) }],
        message: `Removed ${flags.length - keep.length} blank page(s)`
      }
    }
    case 'pdf-info':
    case 'pdf-page-size': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const pages = doc.getPages().map((page, index) => {
        const { width, height } = page.getSize()
        return `Page ${index + 1}: ${width.toFixed(1)} x ${height.toFixed(1)} pt`
      })
      const text = [
        `File: ${file.name}`,
        `Pages: ${doc.getPageCount()}`,
        `Title: ${doc.getTitle() || ''}`,
        `Author: ${doc.getAuthor() || ''}`,
        `Subject: ${doc.getSubject() || ''}`,
        `Keywords: ${doc.getKeywords() || ''}`,
        `Creator: ${doc.getCreator() || ''}`,
        `Producer: ${doc.getProducer() || ''}`,
        '',
        ...pages
      ].join('\n')
      return { files: [], text }
    }
    case 'pdf-metadata': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      if (options.text) doc.setTitle(options.text)
      if (options.fields) {
        for (const line of options.fields.split('\n')) {
          const idx = line.indexOf('=')
          if (idx < 1) continue
          const key = line.slice(0, idx).trim().toLowerCase()
          const value = line.slice(idx + 1).trim()
          if (key === 'title') doc.setTitle(value)
          if (key === 'author') doc.setAuthor(value)
          if (key === 'subject') doc.setSubject(value)
          if (key === 'keywords') doc.setKeywords(value.split(',').map((item) => item.trim()).filter(Boolean))
        }
      }
      return { files: [{ name: `${baseName(file.name)}-metadata.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-remove-metadata':
    case 'pdf-sanitize': {
      const file = requireFile(files, 'a PDF')
      const src = await loadPdf(file.bytes, options.password)
      const out = await PDFDocument.create()
      const pages = await out.copyPages(src, src.getPageIndices())
      pages.forEach((page) => out.addPage(page))
      out.setTitle('')
      out.setAuthor('')
      out.setSubject('')
      out.setKeywords([])
      out.setCreator('DevToolbox X')
      out.setProducer('DevToolbox X')
      if (toolId === 'pdf-sanitize') {
        try {
          out.getForm().flatten()
        } catch {
          // no form
        }
      }
      return { files: [{ name: `${baseName(file.name)}-${toolId === 'pdf-sanitize' ? 'sanitized' : 'clean'}.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-flatten': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      doc.getForm().flatten()
      return { files: [{ name: `${baseName(file.name)}-flat.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-header-footer':
    case 'pdf-stamp':
    case 'pdf-bates': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const start = Math.max(1, Number(options.page || '1'))
      const prefix = options.text || (toolId === 'pdf-bates' ? 'BATES' : toolId === 'pdf-stamp' ? 'STAMP' : 'Header')
      doc.getPages().forEach((page, index) => {
        const { width, height } = page.getSize()
        if (toolId === 'pdf-header-footer') {
          page.drawText(prefix, { x: 48, y: height - 36, size: 11, font, color: rgb(0.2, 0.2, 0.2) })
          page.drawText(options.fields || `Page ${index + 1}`, { x: 48, y: 28, size: 11, font, color: rgb(0.2, 0.2, 0.2) })
        } else if (toolId === 'pdf-stamp') {
          page.drawText(prefix, {
            x: Number(options.x || '72'),
            y: Number(options.y || '72'),
            size: Number(options.size || '28'),
            font,
            color: rgb(0.7, 0.1, 0.1),
            opacity: 0.7
          })
        } else {
          const label = `${prefix}-${String(start + index).padStart(6, '0')}`
          page.drawText(label, { x: width - 140, y: 24, size: 10, font, color: rgb(0.15, 0.15, 0.15) })
        }
      })
      return { files: [{ name: `${baseName(file.name)}-${toolId.replace('pdf-', '')}.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-to-png': {
      const file = requireFile(files, 'a PDF')
      const rendered = await renderPdfPages(file.bytes, { password: options.password, scale: 1.8, mime: 'image/png' })
      const images = rendered.map((page, index) => ({
        name: `${baseName(file.name)}-page-${index + 1}.png`,
        mime: 'image/png',
        bytes: page.bytes
      }))
      return {
        files: images.length === 1 ? images : [await zipFiles(images, `${baseName(file.name)}-png.zip`)],
        previews: rendered.slice(0, 6).map((page) => page.dataUrl)
      }
    }
    case 'pdf-to-text':
    case 'pdf-to-json':
    case 'pdf-to-csv': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      if (toolId === 'pdf-to-text') {
        return { files: [{ name: `${baseName(file.name)}.txt`, mime: 'text/plain', bytes: new TextEncoder().encode(text) }], text }
      }
      if (toolId === 'pdf-to-json') {
        const pages = text.split(/--- Page \d+ ---/).map((part) => part.trim()).filter(Boolean)
        const json = JSON.stringify({ file: file.name, pages }, null, 2)
        return { files: [{ name: `${baseName(file.name)}.json`, mime: 'application/json', bytes: new TextEncoder().encode(json) }], text: json }
      }
      const rows = [['page', 'text'], ...text.split(/--- Page (\d+) ---/).slice(1).reduce<string[][]>((acc, part, index, all) => {
        if (index % 2 === 0) acc.push([part.trim(), (all[index + 1] || '').trim().replace(/\s+/g, ' ')])
        return acc
      }, [])]
      const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
      return { files: [{ name: `${baseName(file.name)}.csv`, mime: 'text/csv', bytes: new TextEncoder().encode(csv) }], text: csv }
    }
    case 'markdown-to-pdf':
    case 'text-to-pdf':
    case 'csv-to-pdf':
    case 'json-to-pdf': {
      const file = files[0]
      const raw = options.html || options.text || (file ? new TextDecoder().decode(file.bytes) : '')
      if (!raw.trim()) throw new Error('Paste content or choose a file')
      let html = ''
      if (toolId === 'markdown-to-pdf') html = markdownToHtml(raw)
      else if (toolId === 'text-to-pdf') html = `<pre>${escapeHtml(raw)}</pre>`
      else if (toolId === 'json-to-pdf') html = `<pre>${escapeHtml(JSON.stringify(JSON.parse(raw), null, 2))}</pre>`
      else {
        const rows = raw.trim().split(/\r?\n/).map((line) => line.split(','))
        html = `<table>${rows.map((row, index) => `<tr>${row.map((cell) => `<${index === 0 ? 'th' : 'td'}>${escapeHtml(cell.trim())}</${index === 0 ? 'th' : 'td'}>`).join('')}</tr>`).join('')}</table>`
      }
      const name = file ? `${baseName(file.name)}.pdf` : `${toolId.replace('-to-pdf', '')}.pdf`
      return { files: [{ name, mime: 'application/pdf', bytes: await htmlToPdfBytes(html) }] }
    }
    case 'pdf-grayscale':
    case 'pdf-invert':
    case 'pdf-scanner': {
      const file = requireFile(files, 'a PDF')
      const transform = toolId === 'pdf-invert' ? invert : toolId === 'pdf-scanner' ? scannerLook : grayscale
      const pages = await imagesFromPdf(file.bytes, options, transform, 'image/jpeg')
      return { files: [{ name: `${baseName(file.name)}-${toolId.replace('pdf-', '')}.pdf`, mime: 'application/pdf', bytes: await rebuildFromImages(pages, 'image/jpeg') }] }
    }
    case 'pdf-add-image': {
      if (files.length < 2) throw new Error('Select a PDF and an image')
      const doc = await loadPdf(files[0].bytes, options.password)
      const imageFile = files[1]
      const kind = imageFile.bytes[0] === 0x89 ? 'png' : 'jpg'
      let embedded
      try {
        embedded = kind === 'png' ? await doc.embedPng(imageFile.bytes) : await doc.embedJpg(imageFile.bytes)
      } catch {
        const bitmap = await createImageBitmap(new Blob([imageFile.bytes.slice()]))
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
        bitmap.close()
        embedded = await doc.embedPng(await canvasToBytes(canvas, 'image/png'))
      }
      const pageIndex = Math.max(0, Number(options.page || '1') - 1)
      const page = doc.getPage(Math.min(pageIndex, doc.getPageCount() - 1))
      const width = Number(options.size || '180')
      const height = (embedded.height / embedded.width) * width
      page.drawImage(embedded, { x: Number(options.x || '72'), y: Number(options.y || '72'), width, height })
      return { files: [{ name: `${baseName(files[0].name)}-image.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-overlay': {
      if (files.length < 2) throw new Error('Select a base PDF and an overlay PDF')
      const base = await loadPdf(files[0].bytes, options.password)
      const overlayBytes = files[1].bytes
      const overlayDoc = await loadPdf(overlayBytes, options.password)
      const count = Math.min(base.getPageCount(), overlayDoc.getPageCount())
      for (let i = 0; i < count; i++) {
        const [embedded] = await base.embedPdf(overlayBytes, [i])
        const page = base.getPage(i)
        const { width, height } = page.getSize()
        page.drawPage(embedded, { x: 0, y: 0, width, height, opacity: Number(options.opacity || '0.45') })
      }
      return { files: [{ name: `${baseName(files[0].name)}-overlay.pdf`, mime: 'application/pdf', bytes: await savePdf(base) }] }
    }
    case 'pdf-resize': {
      const file = requireFile(files, 'a PDF')
      const target = PAGE_SIZES[(options.size || 'a4').toLowerCase()] || PAGE_SIZES.a4
      const src = await loadPdf(file.bytes, options.password)
      const out = await PDFDocument.create()
      for (let i = 0; i < src.getPageCount(); i++) {
        const [embedded] = await out.embedPdf(file.bytes, [i])
        const page = out.addPage(target)
        const scale = Math.min(target[0] / embedded.width, target[1] / embedded.height)
        const width = embedded.width * scale
        const height = embedded.height * scale
        page.drawPage(embedded, { x: (target[0] - width) / 2, y: (target[1] - height) / 2, width, height })
      }
      return { files: [{ name: `${baseName(file.name)}-resized.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdfs-to-zip': {
      if (!files.length) throw new Error('Select PDF files')
      return { files: [await zipFiles(files.map((file) => ({ name: file.name, mime: 'application/pdf', bytes: file.bytes })), 'pdfs.zip')] }
    }
    case 'pdf-attachments': {
      if (files.length < 2) throw new Error('Select a PDF and at least one file to attach')
      const doc = await loadPdf(files[0].bytes, options.password)
      for (const file of files.slice(1)) {
        await doc.attach(file.bytes, file.name, { mimeType: file.type || 'application/octet-stream' })
      }
      return { files: [{ name: `${baseName(files[0].name)}-attached.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-extract-attachments': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const attachments = doc.getAttachments()
      if (!attachments.length) throw new Error('No attachments found')
      const packed = attachments.map((item) => ({
        name: item.name,
        mime: item.mimeType || 'application/octet-stream',
        bytes: item.data
      }))
      return {
        files: packed.length === 1 ? packed : [await zipFiles(packed, `${baseName(file.name)}-attachments.zip`)],
        text: attachments.map((item) => item.name).join('\n')
      }
    }
    case 'pdf-auto-rename': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const title = (doc.getTitle() || '').replace(/[<>:"/\\|?*]+/g, ' ').trim()
      const name = `${title || baseName(file.name)}.pdf`
      return { files: [{ name, mime: 'application/pdf', bytes: file.bytes }], message: `Suggested name: ${name}` }
    }
    case 'pdf-engines': {
      const native = window.electronAPI?.detectPdfEngines ? await window.electronAPI.detectPdfEngines() : []
      const lines = [
        'Built into DevToolbox X',
        '- pdf-lib: merge, split, encrypt, forms, metadata, attachments',
        '- pdf.js: render, text extract, page preview, image extract',
        '- tesseract.js: fallback local OCR',
        '',
        'Bundled and optional engines'
      ]
      if (!native.length) lines.push('- none detected')
      for (const engine of native) lines.push(`- ${engine.name}: ${engine.available ? engine.detail : 'not installed'}`)
      lines.push(
        '',
        'Bundled engines: qpdf, pdfcpu, Tesseract, and libheif for linearize, validate, JSON inspect, decompress, optimize, OCR, and HEIC.',
        'LibreOffice, Pandoc, Ghostscript, PyMuPDF, PaddleOCR, Docling, and similar projects stay optional. DevToolbox X uses local converters for the remaining document formats.'
      )
      return { files: [], text: lines.join('\n') }
    }
    default:
      return null
  }
}
