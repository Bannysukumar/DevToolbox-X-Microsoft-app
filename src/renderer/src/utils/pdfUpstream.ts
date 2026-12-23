import { PDFArray, PDFDict, PDFDocument, PDFName, StandardFonts, degrees, rgb } from '@cantoo/pdf-lib'
import JSZip from 'jszip'
import { canvasToBytes, extractPdfText, loadPdfJs, renderPdfPages } from './pdfRender'
import {
  archiveDocumentToPdf,
  binaryDocumentToPdf,
  decodeImageToPdf,
  deskewCanvas,
  tiffToPdf,
  xmlToPlainText
} from './pdfFormats'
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

async function runEngine(action: string, bytes: Uint8Array, password?: string, filename?: string, target?: string) {
  if (!window.electronAPI?.runPdfEngine) throw new Error('This tool needs the desktop app runtime')
  const result = await window.electronAPI.runPdfEngine({
    action,
    base64: bytesToBase64(bytes),
    password,
    filename,
    target
  })
  if (result.error) throw new Error(result.error)
  return result
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

async function textPdf(name: string, text: string): Promise<PdfJobResult> {
  const html = `<pre style="font-family:Segoe UI,sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre>`
  return { files: [{ name, mime: 'application/pdf', bytes: await htmlToPdfBytes(html) }], text }
}

function encodeBmp(width: number, height: number, data: Uint8ClampedArray): Uint8Array {
  const rowSize = Math.ceil((width * 3) / 4) * 4
  const pixelSize = rowSize * height
  const fileSize = 54 + pixelSize
  const out = new Uint8Array(fileSize)
  const view = new DataView(out.buffer)
  out[0] = 0x42
  out[1] = 0x4d
  view.setUint32(2, fileSize, true)
  view.setUint32(10, 54, true)
  view.setUint32(14, 40, true)
  view.setInt32(18, width, true)
  view.setInt32(22, height, true)
  view.setUint16(26, 1, true)
  view.setUint16(28, 24, true)
  view.setUint32(34, pixelSize, true)
  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y
    for (let x = 0; x < width; x++) {
      const src = (srcY * width + x) * 4
      const dest = 54 + y * rowSize + x * 3
      out[dest] = data[src + 2]
      out[dest + 1] = data[src + 1]
      out[dest + 2] = data[src]
    }
  }
  return out
}

function encodeTiff(width: number, height: number, data: Uint8ClampedArray): Uint8Array {
  const rgb = new Uint8Array(width * height * 3)
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    rgb[j] = data[i]
    rgb[j + 1] = data[i + 1]
    rgb[j + 2] = data[i + 2]
  }
  const ifdOffset = 8
  const entryCount = 11
  const ifdSize = 2 + entryCount * 12 + 4
  const bitsOffset = ifdOffset + ifdSize
  const stripOffset = bitsOffset + 6
  const out = new Uint8Array(stripOffset + rgb.length)
  const view = new DataView(out.buffer)
  out[0] = 0x49
  out[1] = 0x49
  view.setUint16(2, 42, true)
  view.setUint32(4, ifdOffset, true)
  view.setUint16(ifdOffset, entryCount, true)
  const writeEntry = (index: number, tag: number, type: number, count: number, value: number) => {
    const offset = ifdOffset + 2 + index * 12
    view.setUint16(offset, tag, true)
    view.setUint16(offset + 2, type, true)
    view.setUint32(offset + 4, count, true)
    view.setUint32(offset + 8, value, true)
  }
  writeEntry(0, 256, 3, 1, width)
  writeEntry(1, 257, 3, 1, height)
  writeEntry(2, 258, 3, 3, bitsOffset)
  writeEntry(3, 259, 3, 1, 1)
  writeEntry(4, 262, 3, 1, 2)
  writeEntry(5, 273, 4, 1, stripOffset)
  writeEntry(6, 277, 3, 1, 3)
  writeEntry(7, 278, 3, 1, height)
  writeEntry(8, 279, 4, 1, rgb.length)
  writeEntry(9, 282, 5, 1, stripOffset)
  writeEntry(10, 283, 5, 1, stripOffset)
  view.setUint16(bitsOffset, 8, true)
  view.setUint16(bitsOffset + 2, 8, true)
  view.setUint16(bitsOffset + 4, 8, true)
  out.set(rgb, stripOffset)
  return out
}

async function pageCanvases(bytes: Uint8Array, password?: string) {
  const rendered = await renderPdfPages(bytes, { password, scale: 1.6, mime: 'image/png' })
  const pages = []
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
    pages.push({ canvas, ctx, width: page.width, height: page.height })
  }
  return pages
}

async function rebuildFromCanvases(pages: { canvas: HTMLCanvasElement; width: number; height: number }[]) {
  const doc = await PDFDocument.create()
  for (const page of pages) {
    const png = await canvasToBytes(page.canvas, 'image/png')
    const image = await doc.embedPng(png)
    const pdfPage = doc.addPage([page.width, page.height])
    pdfPage.drawImage(image, { x: 0, y: 0, width: page.width, height: page.height })
  }
  return savePdf(doc)
}

async function imageFileToPdf(file: PdfInputFile): Promise<Uint8Array> {
  if (/\.tiff?$/i.test(file.name) || file.type.includes('tiff')) return tiffToPdf(file.bytes)
  return decodeImageToPdf(file)
}

function stripRtf(value: string): string {
  return value
    .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
    .replace(/\\[a-z]+-?\d* ?/gi, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function xmlText(value: string): string {
  return xmlToPlainText(value)
}

async function zipXmlToText(bytes: Uint8Array, innerPath: string): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  const entry = zip.file(innerPath) || Object.values(zip.files).find((file) => file.name.endsWith(innerPath))
  if (!entry) throw new Error(`Could not find ${innerPath} in the archive`)
  return xmlText(await entry.async('string'))
}

async function convertWithNative(file: PdfInputFile): Promise<PdfJobResult> {
  const result = await runEngine('native-convert', file.bytes, undefined, file.name, 'pdf')
  if (!result.base64) throw new Error('Native conversion returned no PDF')
  return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: base64ToBytes(result.base64) }] }
}

function listFonts(doc: PDFDocument): string[] {
  const names = new Set<string>()
  for (const page of doc.getPages()) {
    const fonts = page.node.Resources()?.lookup(PDFName.of('Font'))
    if (!(fonts instanceof PDFDict)) continue
    for (const [name, value] of fonts.entries()) {
      const font = doc.context.lookup(value)
      const base = font instanceof PDFDict ? String(font.lookup(PDFName.of('BaseFont')) || name.decodeText()) : name.decodeText()
      names.add(base.replace(/^\//, ''))
    }
  }
  return [...names]
}

export async function runUpstreamPdfTool(
  toolId: string,
  files: PdfInputFile[],
  options: PdfJobOptions
): Promise<PdfJobResult | null> {
  switch (toolId) {
    case 'pdf-split-every': {
      const file = requireFile(files, 'a PDF')
      const src = await loadPdf(file.bytes, options.password)
      const size = Math.max(1, Number(options.size || '1'))
      const outputs: PdfOutputFile[] = []
      for (let start = 0; start < src.getPageCount(); start += size) {
        const out = await PDFDocument.create()
        const indexes = Array.from({ length: Math.min(size, src.getPageCount() - start) }, (_, i) => start + i)
        const pages = await out.copyPages(src, indexes)
        pages.forEach((page) => out.addPage(page))
        outputs.push({ name: `${baseName(file.name)}-${outputs.length + 1}.pdf`, mime: 'application/pdf', bytes: await savePdf(out) })
      }
      return { files: outputs.length === 1 ? outputs : [await zipFiles(outputs, `${baseName(file.name)}-split.zip`)] }
    }
    case 'pdf-divide':
    case 'pdf-posterize': {
      const file = requireFile(files, 'a PDF')
      const src = await loadPdf(file.bytes, options.password)
      const out = await PDFDocument.create()
      const cols = toolId === 'pdf-posterize' ? Math.max(2, Number(options.size || '2')) : 2
      const rows = toolId === 'pdf-posterize' ? cols : 1
      for (let i = 0; i < src.getPageCount(); i++) {
        const page = src.getPage(i)
        const { width, height } = page.getSize()
        const tileW = width / cols
        const tileH = height / rows
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const [embedded] = await out.embedPdf(file.bytes, [i])
            const tile = out.addPage([tileW, tileH])
            tile.drawPage(embedded, {
              x: -col * tileW,
              y: -(rows - 1 - row) * tileH,
              width,
              height
            })
          }
        }
      }
      return { files: [{ name: `${baseName(file.name)}-${toolId === 'pdf-divide' ? 'divided' : 'poster'}.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-auto-rotate': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      for (const page of doc.getPages()) {
        const { width, height } = page.getSize()
        if (width > height) page.setRotation(degrees((page.getRotation().angle + 90) % 360))
      }
      return { files: [{ name: `${baseName(file.name)}-autorotated.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-scale': {
      const file = requireFile(files, 'a PDF')
      const factor = Math.max(0.1, Number(options.size || '1'))
      const src = await loadPdf(file.bytes, options.password)
      const out = await PDFDocument.create()
      for (let i = 0; i < src.getPageCount(); i++) {
        const [embedded] = await out.embedPdf(file.bytes, [i])
        const page = out.addPage([embedded.width * factor, embedded.height * factor])
        page.drawPage(embedded, { x: 0, y: 0, width: embedded.width * factor, height: embedded.height * factor })
      }
      return { files: [{ name: `${baseName(file.name)}-scaled.pdf`, mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-bookmarks': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdfJs(file.bytes, options.password)
      const outline = await doc.getOutline()
      const lines: string[] = []
      const walk = (items: typeof outline, depth: number) => {
        for (const item of items || []) {
          lines.push(`${'  '.repeat(depth)}${item.title}`)
          if (item.items?.length) walk(item.items, depth + 1)
        }
      }
      walk(outline, 0)
      const text = lines.join('\n') || 'No bookmarks found'
      return { files: [{ name: `${baseName(file.name)}-bookmarks.txt`, mime: 'text/plain', bytes: new TextEncoder().encode(text) }], text }
    }
    case 'pdf-add-bookmark': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const title = options.text || 'Bookmark'
      const pageIndex = Math.max(0, Number(options.page || '1') - 1)
      const page = doc.getPage(Math.min(pageIndex, doc.getPageCount() - 1))
      doc.catalog.set(PDFName.of('Outlines'), doc.context.obj({ Type: 'Outlines', Count: 1 }))
      const outlines = doc.catalog.lookup(PDFName.of('Outlines'), PDFDict)
      const item = doc.context.obj({
        Title: title,
        Parent: outlines,
        Dest: [page.ref, 'XYZ', null, null, null]
      })
      const itemRef = doc.context.register(item)
      outlines.set(PDFName.of('First'), itemRef)
      outlines.set(PDFName.of('Last'), itemRef)
      return { files: [{ name: `${baseName(file.name)}-bookmarked.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-toc': {
      const file = requireFile(files, 'a PDF')
      const js = await loadPdfJs(file.bytes, options.password)
      const outline = await js.getOutline()
      const lines = (outline || []).map((item, index) => `${index + 1}. ${item.title}`)
      if (!lines.length) {
        for (let i = 1; i <= js.numPages; i++) lines.push(`${i}. Page ${i}`)
      }
      const toc = await textPdf(`${baseName(file.name)}-toc.pdf`, `Table of contents\n\n${lines.join('\n')}`)
      const merged = await PDFDocument.create()
      const tocDoc = await loadPdf(toc.files[0].bytes)
      const src = await loadPdf(file.bytes, options.password)
      const tocPages = await merged.copyPages(tocDoc, tocDoc.getPageIndices())
      tocPages.forEach((page) => merged.addPage(page))
      const srcPages = await merged.copyPages(src, src.getPageIndices())
      srcPages.forEach((page) => merged.addPage(page))
      return { files: [{ name: `${baseName(file.name)}-toc.pdf`, mime: 'application/pdf', bytes: await savePdf(merged) }], text: lines.join('\n') }
    }
    case 'pdf-javascript': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdfJs(file.bytes, options.password)
      const actions = await doc.getJSActions()
      const text = actions ? JSON.stringify(Object.fromEntries(actions), null, 2) : 'No JavaScript actions found'
      return { files: [], text }
    }
    case 'pdf-fonts': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const fonts = listFonts(doc)
      const text = fonts.length ? fonts.join('\n') : 'No fonts listed'
      return { files: [{ name: `${baseName(file.name)}-fonts.txt`, mime: 'text/plain', bytes: new TextEncoder().encode(text) }], text }
    }
    case 'pdf-layers': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdfJs(file.bytes, options.password)
      const config = await doc.getOptionalContentConfig()
      const order = typeof config.getOrder === 'function' ? config.getOrder() : null
      const groups = order ? (Array.isArray(order) ? order : [order]) : [...config].map((entry) => entry[1] || entry[0])
      const text = groups.length
        ? groups.map((group) => (typeof group === 'string' ? group : JSON.stringify(group))).join('\n')
        : 'No optional content layers found'
      return { files: [], text }
    }
    case 'pdf-comments': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const lines: string[] = []
      doc.getPages().forEach((page, index) => {
        const annots = page.node.lookup(PDFName.of('Annots'))
        if (!(annots instanceof PDFArray)) return
        for (const annot of annots.asArray()) {
          const dict = doc.context.lookup(annot)
          if (!(dict instanceof PDFDict)) continue
          const subtype = String(dict.lookup(PDFName.of('Subtype')) || '')
          const contents = dict.lookup(PDFName.of('Contents'))
          lines.push(`Page ${index + 1} ${subtype} ${contents ? String(contents) : ''}`.trim())
        }
      })
      const text = lines.join('\n') || 'No comments or annotations found'
      return { files: [], text }
    }
    case 'pdf-remove-annotations': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      for (const page of doc.getPages()) page.node.delete(PDFName.of('Annots'))
      return { files: [{ name: `${baseName(file.name)}-no-annots.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-remove-images': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      for (const page of doc.getPages()) {
        const resources = page.node.Resources()
        const xObject = resources?.lookup(PDFName.of('XObject'))
        if (!(xObject instanceof PDFDict) || !resources) continue
        for (const [name, value] of [...xObject.entries()]) {
          const stream = doc.context.lookup(value)
          if (stream instanceof PDFDict || (stream && 'dict' in stream)) {
            const dict = 'dict' in (stream as { dict?: PDFDict }) ? (stream as { dict: PDFDict }).dict : (stream as PDFDict)
            if (String(dict.lookup(PDFName.of('Subtype'))) === '/Image') xObject.delete(name)
          }
        }
      }
      return { files: [{ name: `${baseName(file.name)}-no-images.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-rasterize':
    case 'pdf-prepare-ai': {
      const file = requireFile(files, 'a PDF')
      const pages = await pageCanvases(file.bytes, options.password)
      const bytes = await rebuildFromCanvases(pages)
      const text = toolId === 'pdf-prepare-ai' ? await extractPdfText(file.bytes, options.password) : undefined
      return { files: [{ name: `${baseName(file.name)}-raster.pdf`, mime: 'application/pdf', bytes }], text }
    }
    case 'pdf-adjust-colors':
    case 'pdf-background':
    case 'pdf-replace-color': {
      const file = requireFile(files, 'a PDF')
      const pages = await pageCanvases(file.bytes, options.password)
      const amount = Number(options.size || (toolId === 'pdf-adjust-colors' ? '20' : '0'))
      for (const page of pages) {
        const data = page.ctx.getImageData(0, 0, page.width, page.height)
        for (let i = 0; i < data.data.length; i += 4) {
          if (toolId === 'pdf-adjust-colors') {
            data.data[i] = Math.max(0, Math.min(255, data.data[i] + amount))
            data.data[i + 1] = Math.max(0, Math.min(255, data.data[i + 1] + amount))
            data.data[i + 2] = Math.max(0, Math.min(255, data.data[i + 2] + amount))
          } else if (toolId === 'pdf-background') {
            if (data.data[i] > 245 && data.data[i + 1] > 245 && data.data[i + 2] > 245) {
              data.data[i] = 255
              data.data[i + 1] = 248
              data.data[i + 2] = 220
            }
          } else if (data.data[i] < 40 && data.data[i + 1] < 40 && data.data[i + 2] < 40) {
            data.data[i] = 20
            data.data[i + 1] = 60
            data.data[i + 2] = 140
          }
        }
        page.ctx.putImageData(data, 0, 0)
      }
      return { files: [{ name: `${baseName(file.name)}-recolored.pdf`, mime: 'application/pdf', bytes: await rebuildFromCanvases(pages) }] }
    }
    case 'pdf-to-webp':
    case 'pdf-to-bmp':
    case 'pdf-to-tiff':
    case 'pdf-to-cbz':
    case 'pdf-to-svg': {
      const file = requireFile(files, 'a PDF')
      const pages = await pageCanvases(file.bytes, options.password)
      const outputs: PdfOutputFile[] = []
      for (const [index, page] of pages.entries()) {
        const image = page.ctx.getImageData(0, 0, page.width, page.height)
        if (toolId === 'pdf-to-webp') {
          const blob = await new Promise<Blob>((resolve, reject) => page.canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('WebP encode failed'))), 'image/webp', 0.86))
          outputs.push({ name: `${baseName(file.name)}-page-${index + 1}.webp`, mime: 'image/webp', bytes: new Uint8Array(await blob.arrayBuffer()) })
        } else if (toolId === 'pdf-to-bmp') {
          outputs.push({ name: `${baseName(file.name)}-page-${index + 1}.bmp`, mime: 'image/bmp', bytes: encodeBmp(page.width, page.height, image.data) })
        } else if (toolId === 'pdf-to-tiff' || toolId === 'pdf-to-cbz') {
          const png = await canvasToBytes(page.canvas, 'image/png')
          if (toolId === 'pdf-to-cbz') outputs.push({ name: `page-${index + 1}.png`, mime: 'image/png', bytes: png })
          else outputs.push({ name: `${baseName(file.name)}-page-${index + 1}.tif`, mime: 'image/tiff', bytes: encodeTiff(page.width, page.height, image.data) })
        } else {
          const png = await canvasToBytes(page.canvas, 'image/png')
          const b64 = bytesToBase64(png)
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}"><image href="data:image/png;base64,${b64}" width="${page.width}" height="${page.height}"/></svg>`
          outputs.push({ name: `${baseName(file.name)}-page-${index + 1}.svg`, mime: 'image/svg+xml', bytes: new TextEncoder().encode(svg) })
        }
      }
      if (toolId === 'pdf-to-cbz') return { files: [await zipFiles(outputs, `${baseName(file.name)}.cbz`)] }
      return { files: outputs.length === 1 ? outputs : [await zipFiles(outputs, `${baseName(file.name)}-pages.zip`)] }
    }
    case 'pdf-permissions': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const userPassword = options.newPassword || options.password || 'devtoolbox'
      doc.encrypt({
        userPassword,
        ownerPassword: options.password || userPassword,
        permissions: {
          printing: options.fields?.includes('noprint') ? false : 'highResolution',
          modifying: !options.fields?.includes('nomodify'),
          copying: !options.fields?.includes('nocopy'),
          annotating: !options.fields?.includes('noannotate'),
          fillingForms: !options.fields?.includes('noforms'),
          contentAccessibility: true,
          documentAssembly: !options.fields?.includes('noassemble')
        }
      })
      return { files: [{ name: `${baseName(file.name)}-permissions.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }], message: `User password: ${userPassword}` }
    }
    case 'pdf-linearize': {
      const file = requireFile(files, 'a PDF')
      const result = await runEngine('qpdf-linearize', file.bytes, options.password)
      if (!result.base64) throw new Error('Linearize returned no PDF')
      return { files: [{ name: `${baseName(file.name)}-linearized.pdf`, mime: 'application/pdf', bytes: base64ToBytes(result.base64) }] }
    }
    case 'pdf-validate': {
      const file = requireFile(files, 'a PDF')
      const qpdf = await runEngine('qpdf-check', file.bytes, options.password)
      let pdfcpuText = ''
      try {
        const pdfcpu = await runEngine('pdfcpu-validate', file.bytes, options.password)
        pdfcpuText = pdfcpu.text || ''
      } catch (error) {
        pdfcpuText = error instanceof Error ? error.message : String(error)
      }
      const text = `qpdf\n${qpdf.text || 'ok'}\n\npdfcpu\n${pdfcpuText}`
      return { files: [], text }
    }
    case 'pdf-inspect-json': {
      const file = requireFile(files, 'a PDF')
      const result = await runEngine('qpdf-json', file.bytes, options.password)
      return {
        files: [{ name: `${baseName(file.name)}.json`, mime: 'application/json', bytes: result.base64 ? base64ToBytes(result.base64) : new TextEncoder().encode(result.text || '') }],
        text: (result.text || '').slice(0, 20000)
      }
    }
    case 'pdf-optimize': {
      const file = requireFile(files, 'a PDF')
      const result = await runEngine('pdfcpu-optimize', file.bytes, options.password)
      if (!result.base64) throw new Error('Optimize returned no PDF')
      return { files: [{ name: `${baseName(file.name)}-optimized.pdf`, mime: 'application/pdf', bytes: base64ToBytes(result.base64) }] }
    }
    case 'pdf-decompress': {
      const file = requireFile(files, 'a PDF')
      const result = await runEngine('qpdf-decompress', file.bytes, options.password)
      if (!result.base64) throw new Error('Decompress returned no PDF')
      return { files: [{ name: `${baseName(file.name)}-decompressed.pdf`, mime: 'application/pdf', bytes: base64ToBytes(result.base64) }] }
    }
    case 'pdf-duplex-collate': {
      if (files.length < 2) throw new Error('Select the front PDF and the back PDF')
      const front = await loadPdf(files[0].bytes, options.password)
      const back = await loadPdf(files[1].bytes, options.password)
      const out = await PDFDocument.create()
      const count = Math.max(front.getPageCount(), back.getPageCount())
      for (let i = 0; i < count; i++) {
        if (i < front.getPageCount()) {
          const [page] = await out.copyPages(front, [i])
          out.addPage(page)
        }
        if (i < back.getPageCount()) {
          const [page] = await out.copyPages(back, [i])
          out.addPage(page)
        }
      }
      return { files: [{ name: 'duplex-collated.pdf', mime: 'application/pdf', bytes: await savePdf(out) }] }
    }
    case 'pdf-page-labels': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const prefix = options.text || ''
      const labels = doc.getPages().map((_, index) => `${prefix}${index + 1}`)
      doc.catalog.set(
        PDFName.of('PageLabels'),
        doc.context.obj({
          Nums: labels.flatMap((label, index) => [index, { P: label }])
        })
      )
      return { files: [{ name: `${baseName(file.name)}-labeled.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }], text: labels.join('\n') }
    }
    case 'pdf-unlock-forms': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const form = doc.getForm()
      for (const field of form.getFields()) {
        try {
          field.disableReadOnly()
        } catch {
          // some field types do not expose read-only flags
        }
      }
      return { files: [{ name: `${baseName(file.name)}-unlocked-forms.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-timestamp': {
      const file = requireFile(files, 'a PDF')
      const doc = await loadPdf(file.bytes, options.password)
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const stamp = options.text || new Date().toISOString()
      for (const page of doc.getPages()) {
        page.drawText(stamp, { x: 48, y: 24, size: 9, font, color: rgb(0.2, 0.2, 0.2) })
      }
      doc.setModificationDate(new Date())
      return { files: [{ name: `${baseName(file.name)}-timestamped.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'pdf-extract-tables': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      const rows = text
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('--- Page'))
        .map((line) => line.split(/\s{2,}|\t/).join(','))
      const csv = rows.join('\n')
      return { files: [{ name: `${baseName(file.name)}-tables.csv`, mime: 'text/csv', bytes: new TextEncoder().encode(csv) }], text: csv }
    }
    case 'pdf-to-html': {
      const file = requireFile(files, 'a PDF')
      const text = await extractPdfText(file.bytes, options.password)
      const html = `<!doctype html><html><body><pre>${escapeHtml(text)}</pre></body></html>`
      return { files: [{ name: `${baseName(file.name)}.html`, mime: 'text/html', bytes: new TextEncoder().encode(html) }], text: html }
    }
    case 'svg-to-pdf':
    case 'bmp-to-pdf':
    case 'tiff-to-pdf':
    case 'heic-to-pdf':
    case 'png-to-pdf':
    case 'webp-to-pdf': {
      const file = requireFile(files, 'an image')
      if (toolId === 'tiff-to-pdf') {
        return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await tiffToPdf(file.bytes) }] }
      }
      if (toolId === 'svg-to-pdf') {
        const svg = new TextDecoder().decode(file.bytes)
        const blob = new Blob([svg], { type: 'image/svg+xml' })
        const url = URL.createObjectURL(blob)
        try {
          const img = new Image()
          img.src = url
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = img.width || 800
          canvas.height = img.height || 600
          canvas.getContext('2d')?.drawImage(img, 0, 0)
          const png = await canvasToBytes(canvas, 'image/png')
          return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await imageFileToPdf({ ...file, bytes: png, type: 'image/png' }) }] }
        } finally {
          URL.revokeObjectURL(url)
        }
      }
      return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await imageFileToPdf(file) }] }
    }
    case 'cbz-to-pdf': {
      const file = requireFile(files, 'a CBZ archive')
      const zip = await JSZip.loadAsync(file.bytes)
      const names = Object.keys(zip.files).filter((name) => /\.(png|jpe?g|webp|gif|bmp)$/i.test(name)).sort()
      if (!names.length) throw new Error('No images found in the CBZ file')
      const doc = await PDFDocument.create()
      for (const name of names) {
        const bytes = await zip.files[name].async('uint8array')
        const pdf = await imageFileToPdf({ name, type: 'image/*', bytes })
        const pageDoc = await loadPdf(pdf)
        const [page] = await doc.copyPages(pageDoc, [0])
        doc.addPage(page)
      }
      return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await savePdf(doc) }] }
    }
    case 'xml-to-pdf': {
      const file = files[0]
      const raw = options.html || (file ? new TextDecoder().decode(file.bytes) : '')
      if (!raw.trim()) throw new Error('Paste XML or choose an XML file')
      return textPdf(`${baseName(file?.name || 'document')}.pdf`, raw)
    }
    case 'rtf-to-pdf': {
      const file = requireFile(files, 'an RTF file')
      return textPdf(`${baseName(file.name)}.pdf`, stripRtf(new TextDecoder().decode(file.bytes)))
    }
    case 'email-to-pdf': {
      const file = requireFile(files, 'an email file')
      return textPdf(`${baseName(file.name)}.pdf`, new TextDecoder().decode(file.bytes))
    }
    case 'odt-to-pdf': {
      const file = requireFile(files, 'an ODT file')
      try {
        return await textPdf(`${baseName(file.name)}.pdf`, await zipXmlToText(file.bytes, 'content.xml'))
      } catch {
        return convertWithNative(file)
      }
    }
    case 'ods-to-pdf': {
      const file = requireFile(files, 'an ODS file')
      try {
        return await textPdf(`${baseName(file.name)}.pdf`, await zipXmlToText(file.bytes, 'content.xml'))
      } catch {
        return convertWithNative(file)
      }
    }
    case 'odp-to-pdf': {
      const file = requireFile(files, 'an ODP file')
      try {
        return await textPdf(`${baseName(file.name)}.pdf`, await zipXmlToText(file.bytes, 'content.xml'))
      } catch {
        return convertWithNative(file)
      }
    }
    case 'epub-to-pdf':
    case 'fb2-to-pdf': {
      const file = requireFile(files, 'an ebook')
      if (toolId === 'fb2-to-pdf') return textPdf(`${baseName(file.name)}.pdf`, xmlText(new TextDecoder().decode(file.bytes)))
      const zip = await JSZip.loadAsync(file.bytes)
      const htmlFiles = Object.keys(zip.files).filter((name) => /\.(xhtml|html|htm)$/i.test(name)).sort()
      const parts = []
      for (const name of htmlFiles) parts.push(await zip.files[name].async('string'))
      if (!parts.length) {
        return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await archiveDocumentToPdf(file, htmlToPdfBytes) }] }
      }
      return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await htmlToPdfBytes(parts.join('<div style="page-break-after:always"></div>')) }] }
    }
    case 'xps-to-pdf':
    case 'odg-to-pdf':
    case 'pages-to-pdf':
    case 'vsd-to-pdf':
    case 'wps-to-pdf':
    case 'pub-to-pdf':
    case 'psd-to-pdf':
    case 'mobi-to-pdf':
    case 'wpd-to-pdf': {
      const file = requireFile(files, 'a document')
      try {
        return { files: [{ name: `${baseName(file.name)}.pdf`, mime: 'application/pdf', bytes: await binaryDocumentToPdf(file, htmlToPdfBytes) }] }
      } catch (error) {
        try {
          return await convertWithNative(file)
        } catch {
          throw error
        }
      }
    }
    case 'pdf-deskew': {
      const file = requireFile(files, 'a PDF')
      const pages = await pageCanvases(file.bytes, options.password)
      const deskewed = pages.map((page) => {
        const canvas = deskewCanvas(page.canvas)
        return { canvas, width: canvas.width, height: canvas.height }
      })
      return { files: [{ name: `${baseName(file.name)}-deskew.pdf`, mime: 'application/pdf', bytes: await rebuildFromCanvases(deskewed) }] }
    }
    default:
      return null
  }
}
