import { _electron as electron } from '@playwright/test'
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib'
import { Document, Packer, Paragraph, TextRun } from 'docx'
import JSZip from 'jszip'
import PptxGenJS from 'pptxgenjs'
import * as XLSX from 'xlsx'
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'

const root = process.cwd()
const fixtureDir = path.join(root, 'release', 'pdf-fixtures')
const mainPath = path.join(root, 'dist-electron/main/main.js')

function write(name, data) {
  const file = path.join(fixtureDir, name)
  fs.writeFileSync(file, data)
  return file
}

function writeTiff(name, width, height, rgb) {
  const ifdOffset = 8
  const entryCount = 10
  const ifdSize = 2 + entryCount * 12 + 4
  const bitsOffset = ifdOffset + ifdSize
  const stripOffset = bitsOffset + 6
  const out = Buffer.alloc(stripOffset + rgb.length)
  out.write('II', 0)
  out.writeUInt16LE(42, 2)
  out.writeUInt32LE(ifdOffset, 4)
  out.writeUInt16LE(entryCount, ifdOffset)
  const writeEntry = (index, tag, type, count, value) => {
    const offset = ifdOffset + 2 + index * 12
    out.writeUInt16LE(tag, offset)
    out.writeUInt16LE(type, offset + 2)
    out.writeUInt32LE(count, offset + 4)
    out.writeUInt32LE(value, offset + 8)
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
  writeEntry(9, 284, 3, 1, 1)
  out.writeUInt16LE(8, bitsOffset)
  out.writeUInt16LE(8, bitsOffset + 2)
  out.writeUInt16LE(8, bitsOffset + 4)
  rgb.copy(out, stripOffset)
  return write(name, out)
}

function writeMobi(name, text) {
  const payload = Buffer.from(text, 'utf8')
  const header = Buffer.alloc(16)
  header.writeUInt16BE(1, 0)
  header.writeUInt32BE(payload.length, 4)
  header.writeUInt16BE(1, 8)
  header.writeUInt16BE(4096, 10)
  const record0 = Buffer.concat([header, Buffer.from('MOBI'), Buffer.alloc(24)])
  const pdb = Buffer.alloc(78)
  pdb.write('DevToolbox MOBI fixture', 0)
  pdb.write('BOOKMOBI', 60)
  pdb.writeUInt16BE(2, 76)
  const info = Buffer.alloc(16)
  const rec0 = 78 + 16
  info.writeUInt32BE(rec0, 0)
  info.writeUInt32BE(rec0 + record0.length, 8)
  return write(name, Buffer.concat([pdb, info, record0, payload]))
}

function writePsd(name, jpeg) {
  const thumb = Buffer.alloc(28 + jpeg.length)
  thumb.writeUInt32BE(1, 0)
  thumb.writeUInt32BE(1, 4)
  thumb.writeUInt32BE(1, 8)
  thumb.writeUInt32BE(4, 12)
  thumb.writeUInt32BE(thumb.length, 16)
  thumb.writeUInt32BE(jpeg.length, 20)
  thumb.writeUInt16BE(24, 24)
  thumb.writeUInt16BE(1, 26)
  jpeg.copy(thumb, 28)
  const resource = Buffer.alloc(12 + thumb.length + (thumb.length % 2))
  resource.write('8BIM', 0)
  resource.writeUInt16BE(1036, 4)
  resource.writeUInt16BE(0, 6)
  resource.writeUInt32BE(thumb.length, 8)
  thumb.copy(resource, 12)
  const header = Buffer.alloc(26)
  header.write('8BPS', 0)
  header.writeUInt16BE(1, 4)
  header.writeUInt16BE(3, 12)
  header.writeUInt32BE(1, 14)
  header.writeUInt32BE(1, 18)
  header.writeUInt16BE(8, 22)
  header.writeUInt16BE(3, 24)
  const color = Buffer.alloc(4)
  const resourcesLen = Buffer.alloc(4)
  resourcesLen.writeUInt32BE(resource.length, 0)
  const layers = Buffer.alloc(4)
  return write(name, Buffer.concat([header, color, resourcesLen, resource, layers, Buffer.from([0, 0, 0, 0])]))
}

async function makeTextPdf(name, lines, pages = 2) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([595, 842])
    page.drawText(`${lines} — page ${i + 1}`, { x: 72, y: 760, size: 16, font, color: rgb(0, 0, 0) })
    page.drawText('DevToolbox X PDF fixture for merge split compress convert and edit tests.', {
      x: 72, y: 730, size: 12, font
    })
  }
  return write(name, await doc.save())
}

async function makeFormPdf() {
  const doc = await PDFDocument.create()
  const page = doc.addPage([595, 842])
  const form = doc.getForm()
  const field = form.createTextField('fullName')
  field.setText('')
  field.addToPage(page, { x: 72, y: 700, width: 240, height: 24 })
  return write('form.pdf', await doc.save())
}

async function makeProtectedPdf(sourcePath) {
  const doc = await PDFDocument.load(fs.readFileSync(sourcePath))
  doc.encrypt({ userPassword: 'secret123', ownerPassword: 'secret123' })
  return write('locked.pdf', await doc.save())
}

async function makeFixtures() {
  fs.mkdirSync(fixtureDir, { recursive: true })
  const a = await makeTextPdf('a.pdf', 'Alpha document', 2)
  const b = await makeTextPdf('b.pdf', 'Beta document', 1)
  await makeTextPdf('c.pdf', 'Gamma compare', 1)
  await makeFormPdf()
  await makeProtectedPdf(a)

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  )
  write('pixel.png', png)
  const bmp = Buffer.alloc(58)
  bmp.write('BM', 0)
  bmp.writeUInt32LE(58, 2)
  bmp.writeUInt32LE(54, 10)
  bmp.writeUInt32LE(40, 14)
  bmp.writeInt32LE(1, 18)
  bmp.writeInt32LE(1, 22)
  bmp.writeUInt16LE(1, 26)
  bmp.writeUInt16LE(24, 28)
  bmp.writeUInt32LE(4, 34)
  bmp[54] = 0x20
  bmp[55] = 0x4e
  bmp[56] = 0x1d
  write('pixel.bmp', bmp)
  const jpg = Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjP/wAALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
    'base64'
  )
  write('pixel.jpg', jpg)

  const word = new Document({
    sections: [{ children: [new Paragraph({ children: [new TextRun('Hello from Word fixture')] })] }]
  })
  write('sample.docx', Buffer.from(await Packer.toBuffer(word)))

  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Name', 'Value'], ['Tool', 'PDF']]), 'Sheet1')
  write('sample.xlsx', XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }))

  const pptx = new PptxGenJS()
  const slide = pptx.addSlide()
  slide.addText('Hello from PowerPoint fixture', { x: 0.5, y: 0.5, w: 8, h: 1 })
  const pptxBuf = await pptx.write({ outputType: 'nodebuffer' })
  write('sample.pptx', Buffer.from(pptxBuf))

  write('sample.html', '<h1>HTML fixture</h1><p>Convert this page to PDF.</p>')
  write('sample.md', '# Markdown fixture\n\nConvert this note to PDF.')
  write('sample.txt', 'Plain text fixture for PDF conversion.')
  write('sample.csv', 'Name,Value\nTool,PDF')
  write('sample.json', '{"tool":"PDF","ok":true}')
  write('sample.xml', '<note><body>XML fixture</body></note>')
  write('sample.rtf', '{\\rtf1\\ansi RTF fixture for PDF conversion.}')
  write('sample.eml', 'From: tester@example.com\nSubject: Email fixture\n\nEmail body for PDF conversion.')
  write('sample.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#1d4ed8"/><text x="16" y="46" fill="#fff">SVG</text></svg>')
  write('sample.fb2', '<FictionBook><body><p>FB2 fixture</p></body></FictionBook>')
  const odt = new JSZip()
  odt.file('content.xml', '<office:document-content><office:body><office:text><text:p>ODT fixture</text:p></office:text></office:body></office:document-content>')
  write('sample.odt', await odt.generateAsync({ type: 'nodebuffer' }))
  write('sample.ods', await odt.generateAsync({ type: 'nodebuffer' }))
  write('sample.odp', await odt.generateAsync({ type: 'nodebuffer' }))
  const epub = new JSZip()
  epub.file('index.xhtml', '<html><body><p>EPUB fixture</p></body></html>')
  write('sample.epub', await epub.generateAsync({ type: 'nodebuffer' }))
  const cbz = new JSZip()
  cbz.file('page-1.png', png)
  write('sample.cbz', await cbz.generateAsync({ type: 'nodebuffer' }))

  writeTiff('pixel.tif', 1, 1, Buffer.from([0x1d, 0x4e, 0x20]))
  const xps = new JSZip()
  xps.file('Documents/1/Pages/1.fpage', '<FixedPage><Glyphs UnicodeString="XPS fixture for PDF conversion"/></FixedPage>')
  write('sample.xps', await xps.generateAsync({ type: 'nodebuffer' }))
  const odg = new JSZip()
  odg.file('content.xml', '<office:document-content><office:body><office:drawing><text:p>ODG fixture for PDF conversion</text:p></office:drawing></office:body></office:document-content>')
  write('sample.odg', await odg.generateAsync({ type: 'nodebuffer' }))
  const pages = new JSZip()
  pages.file('preview.jpg', jpg)
  write('sample.pages', await pages.generateAsync({ type: 'nodebuffer' }))
  const vsdx = new JSZip()
  vsdx.file('visio/pages/page1.xml', '<PageContents><Text>Visio fixture for PDF conversion</Text></PageContents>')
  write('sample.vsdx', await vsdx.generateAsync({ type: 'nodebuffer' }))
  const wps = new JSZip()
  wps.file('word/document.xml', '<w:document><w:body><w:p><w:r><w:t>WPS fixture for PDF conversion</w:t></w:r></w:p></w:body></w:document>')
  write('sample.wps', await wps.generateAsync({ type: 'nodebuffer' }))
  writeMobi('sample.mobi', 'MOBI fixture for PDF conversion')
  write('sample.pub', 'Publisher fixture for PDF conversion with readable text')
  write('sample.wpd', 'WordPerfect fixture for PDF conversion with readable text')
  writePsd('sample.psd', jpg)

  const imageDoc = await PDFDocument.create()
  const embeddedPng = await imageDoc.embedPng(png)
  const imagePage = imageDoc.addPage([200, 200])
  imagePage.drawImage(embeddedPng, { x: 20, y: 20, width: 80, height: 80 })
  write('image.pdf', await imageDoc.save())

  const attached = await PDFDocument.load(fs.readFileSync(a))
  await attached.attach(fs.readFileSync(path.join(fixtureDir, 'sample.txt')), 'sample.txt', { mimeType: 'text/plain' })
  write('attached.pdf', await attached.save())
  return { a, b }
}

async function openPdfHub(win) {
  await win.getByRole('button', { name: 'PDF Tools' }).click()
  await win.getByRole('heading', { name: 'PDF Tools' }).waitFor({ timeout: 10000 })
}

async function openTool(win, name) {
  await openPdfHub(win)
  const filter = win.getByPlaceholder('Filter PDF tools…')
  await filter.fill(name)
  const card = win.locator('.surface-card').filter({ has: win.getByText(name, { exact: true }) }).first()
  await card.locator('button').nth(1).click()
  await win.getByRole('heading', { name }).waitFor({ timeout: 15000 })
  await win.getByRole('button', { name: 'Run tool' }).waitFor({ timeout: 15000 })
}

async function fillByLabel(win, label, value) {
  const field = win.locator('label', { hasText: label }).locator('input, textarea').first()
  await field.fill(value)
}

async function runAndWait(win, timeout = 30000) {
  await win.getByRole('button', { name: 'Run tool' }).click()
  await win.getByRole('button', { name: 'Working…' }).waitFor({ timeout: 5000 }).catch(() => {})
  await win.getByRole('button', { name: 'Run tool' }).waitFor({ timeout })
}

async function collectOutcome(win) {
  const error = await win.locator('.text-destructive').allTextContents()
  const downloads = await win.getByRole('button', { name: 'Download' }).count()
  const ready = await win.getByText('Ready').count()
  const text = await win.locator('textarea[readonly]').inputValue().catch(() => '')
  const body = await win.locator('main').innerText()
  return {
    error: error.filter(Boolean).join(' | '),
    downloads,
    ready: ready > 0,
    text: text.slice(0, 180),
    body: body.slice(0, 400)
  }
}

async function drawSignature(win) {
  const canvas = win.locator('canvas').first()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Signature canvas missing')
  await win.mouse.move(box.x + 30, box.y + 80)
  await win.mouse.down()
  await win.mouse.move(box.x + 180, box.y + 40)
  await win.mouse.move(box.x + 260, box.y + 110)
  await win.mouse.up()
}

const cases = [
  { id: 'pdf-merge', name: 'Merge PDF', files: ['a.pdf', 'b.pdf'], expectFile: true },
  { id: 'pdf-split', name: 'Split PDF', files: ['a.pdf'], options: { Pages: '1' }, expectFile: true },
  { id: 'pdf-compress', name: 'Compress PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-word', name: 'PDF to Word', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-powerpoint', name: 'PDF to PowerPoint', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-excel', name: 'PDF to Excel', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'word-to-pdf', name: 'Word to PDF', files: ['sample.docx'], expectFile: true, timeout: 45000 },
  { id: 'powerpoint-to-pdf', name: 'PowerPoint to PDF', files: ['sample.pptx'], expectFile: true, timeout: 45000 },
  { id: 'excel-to-pdf', name: 'Excel to PDF', files: ['sample.xlsx'], expectFile: true, timeout: 45000 },
  { id: 'pdf-edit', name: 'Edit PDF', files: ['a.pdf'], options: { Text: 'Edited locally', Page: '1' }, expectFile: true },
  { id: 'pdf-to-jpg', name: 'PDF to JPG', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'jpg-to-pdf', name: 'JPG to PDF', files: ['pixel.jpg', 'pixel.png'], expectFile: true },
  { id: 'pdf-sign', name: 'Sign PDF', files: ['a.pdf'], sign: true, expectFile: true },
  { id: 'pdf-watermark', name: 'Watermark PDF', files: ['a.pdf'], options: { Text: 'INTERNAL' }, expectFile: true },
  { id: 'pdf-rotate', name: 'Rotate PDF', files: ['a.pdf'], options: { Degrees: '90' }, expectFile: true },
  { id: 'html-to-pdf', name: 'HTML to PDF', options: { HTML: '<h1>HTML fixture</h1><p>Local conversion</p>' }, expectFile: true, timeout: 45000 },
  { id: 'pdf-unlock', name: 'Unlock PDF', files: ['locked.pdf'], options: { 'Current password': 'secret123' }, expectFile: true },
  { id: 'pdf-protect', name: 'Protect PDF', files: ['a.pdf'], options: { 'New password': 'secret123' }, expectFile: true },
  { id: 'pdf-organize', name: 'Organize PDF', files: ['a.pdf'], options: { 'Page order': '2,1' }, expectFile: true },
  { id: 'pdf-to-pdfa', name: 'PDF to PDF/A', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-repair', name: 'Repair PDF', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-page-numbers', name: 'Page Numbers', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-scan', name: 'Scan to PDF', files: ['pixel.jpg'], expectFile: true },
  { id: 'pdf-ocr', name: 'OCR PDF', files: ['a.pdf'], expectFile: true, timeout: 180000 },
  { id: 'pdf-compare', name: 'Compare PDF', files: ['a.pdf', 'c.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-redact', name: 'Redact PDF', files: ['a.pdf'], options: { Page: '1', 'Redact box %': '10,10,50,10' }, expectFile: true, timeout: 45000 },
  { id: 'pdf-crop', name: 'Crop PDF', files: ['a.pdf'], options: { 'Margin (pt)': '24' }, expectFile: true },
  { id: 'pdf-forms', name: 'PDF Forms', files: ['form.pdf'], options: { 'Field values': 'fullName=Bannysukumar' }, expectFile: true },
  { id: 'pdf-summarize', name: 'PDF Summarizer', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-translate', name: 'Translate PDF', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-to-markdown', name: 'PDF to Markdown', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-view', name: 'View PDF', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-extract-pages', name: 'Extract Pages', files: ['a.pdf'], options: { Pages: '1' }, expectFile: true },
  { id: 'pdf-remove-pages', name: 'Remove Pages', files: ['a.pdf'], options: { Pages: '2' }, expectFile: true },
  { id: 'pdf-reverse', name: 'Reverse Pages', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-blank-page', name: 'Add Blank Page', files: ['a.pdf'], options: { 'Insert after page': '1' }, expectFile: true },
  { id: 'pdf-duplicate', name: 'Duplicate Pages', files: ['a.pdf'], options: { Pages: '1' }, expectFile: true },
  { id: 'pdf-alternate-merge', name: 'Alternate Merge', files: ['a.pdf', 'b.pdf'], expectFile: true },
  { id: 'pdf-nup', name: 'N-up PDF', files: ['a.pdf'], options: { Size: '2' }, expectFile: true, timeout: 45000 },
  { id: 'pdf-booklet', name: 'PDF Booklet', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-single-page', name: 'Combine to Single Page', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-extract-images', name: 'Extract Images', files: ['image.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-remove-blank', name: 'Remove Blank Pages', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-info', name: 'PDF Info', files: ['a.pdf'], expectText: true },
  { id: 'pdf-page-size', name: 'Page Dimensions', files: ['a.pdf'], expectText: true },
  { id: 'pdf-metadata', name: 'Edit Metadata', files: ['a.pdf'], options: { Text: 'Fixture Title', 'Metadata lines': 'author=DevToolbox' }, expectFile: true },
  { id: 'pdf-remove-metadata', name: 'Remove Metadata', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-sanitize', name: 'Sanitize PDF', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-flatten', name: 'Flatten PDF', files: ['form.pdf'], expectFile: true },
  { id: 'pdf-header-footer', name: 'Header & Footer', files: ['a.pdf'], options: { Text: 'Header', Footer: 'Footer' }, expectFile: true },
  { id: 'pdf-stamp', name: 'Add Stamp', files: ['a.pdf'], options: { Text: 'APPROVED', Page: '1' }, expectFile: true },
  { id: 'pdf-bates', name: 'Bates Numbering', files: ['a.pdf'], options: { Text: 'DTX', 'Start number': '1' }, expectFile: true },
  { id: 'pdf-to-png', name: 'PDF to PNG', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-text', name: 'PDF to Text', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-json', name: 'PDF to JSON', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-csv', name: 'PDF to CSV', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'markdown-to-pdf', name: 'Markdown to PDF', files: ['sample.md'], expectFile: true, timeout: 45000 },
  { id: 'text-to-pdf', name: 'Text to PDF', files: ['sample.txt'], expectFile: true, timeout: 45000 },
  { id: 'csv-to-pdf', name: 'CSV to PDF', files: ['sample.csv'], expectFile: true, timeout: 45000 },
  { id: 'json-to-pdf', name: 'JSON to PDF', files: ['sample.json'], expectFile: true, timeout: 45000 },
  { id: 'pdf-grayscale', name: 'PDF to Grayscale', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-invert', name: 'Invert PDF Colors', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-scanner', name: 'Scanner Effect', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-add-image', name: 'Add Image', files: ['a.pdf', 'pixel.png'], options: { Page: '1' }, expectFile: true },
  { id: 'pdf-overlay', name: 'Overlay PDFs', files: ['a.pdf', 'b.pdf'], expectFile: true },
  { id: 'pdf-resize', name: 'Resize PDF Pages', files: ['a.pdf'], options: { 'Page size': 'a4' }, expectFile: true },
  { id: 'pdfs-to-zip', name: 'PDFs to ZIP', files: ['a.pdf', 'b.pdf'], expectFile: true },
  { id: 'pdf-attachments', name: 'Add Attachments', files: ['a.pdf', 'sample.txt'], expectFile: true },
  { id: 'pdf-extract-attachments', name: 'Extract Attachments', files: ['attached.pdf'], expectFile: true },
  { id: 'pdf-auto-rename', name: 'Auto Rename PDF', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-engines', name: 'PDF Engines', expectText: true },
  { id: 'pdf-split-every', name: 'Split Every N Pages', files: ['a.pdf'], options: { 'Pages per file': '1' }, expectFile: true },
  { id: 'pdf-divide', name: 'Divide Pages', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-posterize', name: 'Posterize PDF', files: ['a.pdf'], options: { 'Grid size': '2' }, expectFile: true },
  { id: 'pdf-auto-rotate', name: 'Auto Rotate', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-scale', name: 'Scale Pages', files: ['a.pdf'], options: { 'Scale factor': '1.0' }, expectFile: true },
  { id: 'pdf-bookmarks', name: 'List Bookmarks', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-add-bookmark', name: 'Add Bookmark', files: ['a.pdf'], options: { 'Bookmark title': 'Start', Page: '1' }, expectFile: true },
  { id: 'pdf-toc', name: 'Table of Contents', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-javascript', name: 'List JavaScript', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-fonts', name: 'List Fonts', files: ['a.pdf'], expectText: true },
  { id: 'pdf-layers', name: 'PDF Layers', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-comments', name: 'List Comments', files: ['a.pdf'], expectText: true },
  { id: 'pdf-remove-annotations', name: 'Remove Annotations', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-remove-images', name: 'Remove Images', files: ['image.pdf'], expectFile: true },
  { id: 'pdf-rasterize', name: 'Rasterize PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-prepare-ai', name: 'Prepare PDF for AI', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-adjust-colors', name: 'Adjust Colors', files: ['a.pdf'], options: { Brightness: '10' }, expectFile: true, timeout: 45000 },
  { id: 'pdf-background', name: 'Background Color', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-replace-color', name: 'Replace Text Color', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-webp', name: 'PDF to WebP', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-bmp', name: 'PDF to BMP', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-tiff', name: 'PDF to TIFF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-cbz', name: 'PDF to CBZ', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-svg', name: 'PDF to SVG', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-permissions', name: 'Change Permissions', files: ['a.pdf'], options: { 'New password': 'secret123', Restrictions: 'noprint' }, expectFile: true },
  { id: 'pdf-linearize', name: 'Linearize PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-validate', name: 'Validate PDF', files: ['a.pdf'], expectText: true, timeout: 45000 },
  { id: 'pdf-inspect-json', name: 'PDF Structure JSON', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-optimize', name: 'Optimize PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-decompress', name: 'Decompress PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-duplex-collate', name: 'Duplex Collate', files: ['a.pdf', 'b.pdf'], expectFile: true },
  { id: 'pdf-page-labels', name: 'Page Labels', files: ['a.pdf'], options: { 'Label prefix': 'A-' }, expectFile: true },
  { id: 'pdf-unlock-forms', name: 'Unlock PDF Forms', files: ['form.pdf'], expectFile: true },
  { id: 'pdf-timestamp', name: 'Timestamp PDF', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-extract-tables', name: 'Extract Tables', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-to-html', name: 'PDF to HTML', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'svg-to-pdf', name: 'SVG to PDF', files: ['sample.svg'], expectFile: true, timeout: 45000 },
  { id: 'png-to-pdf', name: 'PNG to PDF', files: ['pixel.png'], expectFile: true },
  { id: 'bmp-to-pdf', name: 'BMP to PDF', files: ['pixel.bmp'], expectFile: true },
  { id: 'webp-to-pdf', name: 'WebP to PDF', files: ['pixel.webp'], expectFile: true },
  { id: 'tiff-to-pdf', name: 'TIFF to PDF', files: ['pixel.tif'], expectFile: true },
  { id: 'heic-to-pdf', name: 'HEIC to PDF', files: ['pixel.heic'], expectFile: true, timeout: 45000 },
  { id: 'cbz-to-pdf', name: 'CBZ to PDF', files: ['sample.cbz'], expectFile: true },
  { id: 'xml-to-pdf', name: 'XML to PDF', files: ['sample.xml'], expectFile: true, timeout: 45000 },
  { id: 'rtf-to-pdf', name: 'RTF to PDF', files: ['sample.rtf'], expectFile: true, timeout: 45000 },
  { id: 'email-to-pdf', name: 'Email to PDF', files: ['sample.eml'], expectFile: true, timeout: 45000 },
  { id: 'odt-to-pdf', name: 'ODT to PDF', files: ['sample.odt'], expectFile: true, timeout: 45000 },
  { id: 'ods-to-pdf', name: 'ODS to PDF', files: ['sample.ods'], expectFile: true, timeout: 45000 },
  { id: 'odp-to-pdf', name: 'ODP to PDF', files: ['sample.odp'], expectFile: true, timeout: 45000 },
  { id: 'epub-to-pdf', name: 'EPUB to PDF', files: ['sample.epub'], expectFile: true, timeout: 45000 },
  { id: 'fb2-to-pdf', name: 'FB2 to PDF', files: ['sample.fb2'], expectFile: true, timeout: 45000 },
  { id: 'xps-to-pdf', name: 'XPS to PDF', files: ['sample.xps'], expectFile: true, timeout: 45000 },
  { id: 'odg-to-pdf', name: 'ODG to PDF', files: ['sample.odg'], expectFile: true, timeout: 45000 },
  { id: 'pages-to-pdf', name: 'Pages to PDF', files: ['sample.pages'], expectFile: true, timeout: 45000 },
  { id: 'pub-to-pdf', name: 'Publisher to PDF', files: ['sample.pub'], expectFile: true, timeout: 45000 },
  { id: 'vsd-to-pdf', name: 'Visio to PDF', files: ['sample.vsdx'], expectFile: true, timeout: 45000 },
  { id: 'psd-to-pdf', name: 'PSD to PDF', files: ['sample.psd'], expectFile: true, timeout: 45000 },
  { id: 'mobi-to-pdf', name: 'MOBI to PDF', files: ['sample.mobi'], expectFile: true, timeout: 45000 },
  { id: 'wpd-to-pdf', name: 'WordPerfect to PDF', files: ['sample.wpd'], expectFile: true, timeout: 45000 },
  { id: 'wps-to-pdf', name: 'WPS to PDF', files: ['sample.wps'], expectFile: true, timeout: 45000 },
  { id: 'pdf-deskew', name: 'Deskew PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-annotate', name: 'Annotate PDF', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-filter-text', name: 'Filter Pages by Text', files: ['a.pdf'], options: { Text: 'Alpha' }, expectFile: true },
  { id: 'pdf-filter-rotation', name: 'Filter Pages by Rotation', files: ['a.pdf'], options: { Degrees: '0' }, expectFile: true },
  { id: 'pdf-filter-size', name: 'Filter Pages by Size', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-auto-redact', name: 'Auto Redact Text', files: ['a.pdf'], options: { Text: 'Alpha' }, expectFile: true },
  { id: 'pdf-split-bookmarks', name: 'Split by Bookmarks', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-to-xml', name: 'PDF to XML', files: ['a.pdf'], expectFile: true, expectText: true },
  { id: 'pdf-check-signature', name: 'Check Signature', files: ['a.pdf'], expectText: true },
  { id: 'pdf-remove-signature', name: 'Remove Signature', files: ['a.pdf'], expectFile: true },
  { id: 'pdf-remove-restrictions', name: 'Remove Restrictions', files: ['a.pdf'], expectFile: true, timeout: 45000 },
  { id: 'pdf-fix-size', name: 'Fix Page Size', files: ['a.pdf'], options: { Size: 'a4' }, expectFile: true },
  { id: 'pdf-rotate-custom', name: 'Rotate by Angle', files: ['a.pdf'], options: { Degrees: '90' }, expectFile: true },
  { id: 'pdf-form-creator', name: 'Create Form Field', files: ['a.pdf'], options: { Text: 'fullName', Page: '1' }, expectFile: true },
  { id: 'pdf-edit-attachments', name: 'Edit Attachments', files: ['attached.pdf'], expectFile: true, expectText: true },
  { id: 'pdf-outline-fonts', name: 'Outline Fonts', files: ['a.pdf'], expectFile: true, timeout: 45000 }
]

async function main() {
  if (!fs.existsSync(mainPath)) throw new Error('Run npm run build first')
  const only = (process.env.PDF_TEST_IDS || '').split(',').map((id) => id.trim()).filter(Boolean)
  const selected = only.length ? cases.filter((testCase) => only.includes(testCase.id)) : cases
  await makeFixtures()

  const app = await electron.launch({
    args: [mainPath],
    env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: 'true' }
  })
  const win = await app.firstWindow({ timeout: 30000 })
  await win.waitForLoadState('domcontentloaded')
  await win.waitForTimeout(1200)
  const jpegDataUrl = await win.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 48
    canvas.height = 32
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#1d4ed8'
    ctx.fillRect(0, 0, 48, 32)
    ctx.fillStyle = '#ffffff'
    ctx.font = '12px sans-serif'
    ctx.fillText('PDF', 10, 20)
    return canvas.toDataURL('image/jpeg', 0.92)
  })
  write('pixel.jpg', Buffer.from(jpegDataUrl.split(',')[1], 'base64'))
  const webpDataUrl = await win.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 48
    canvas.height = 32
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#1d4ed8'
    ctx.fillRect(0, 0, 48, 32)
    return canvas.toDataURL('image/webp', 0.92)
  })
  if (webpDataUrl.startsWith('data:image/webp')) {
    write('pixel.webp', Buffer.from(webpDataUrl.split(',')[1], 'base64'))
  }
  const jpg = fs.readFileSync(path.join(fixtureDir, 'pixel.jpg'))
  writePsd('sample.psd', jpg)
  const pages = new JSZip()
  pages.file('preview.jpg', jpg)
  write('sample.pages', await pages.generateAsync({ type: 'nodebuffer' }))
  const heicOut = path.join(fixtureDir, 'pixel.heic')
  if (!fs.existsSync(heicOut) || fs.statSync(heicOut).size < 100) {
    const heicTry = spawnSync('ffmpeg', ['-y', '-i', path.join(fixtureDir, 'pixel.jpg'), '-c:v', 'libx265', '-f', 'heif', heicOut], { encoding: 'utf8' })
    if (heicTry.status !== 0 || !fs.existsSync(heicOut)) {
      process.stdout.write('HEIC fixture missing; download release/pdf-fixtures/pixel.heic before the HEIC test\n')
    }
  }

  const results = []
  for (const testCase of selected) {
    const started = Date.now()
    process.stdout.write(`Testing ${testCase.name}...\n`)
    try {
      await openTool(win, testCase.name)
      if (testCase.files?.length) {
        await win.locator('input[type=file]').setInputFiles(testCase.files.map((name) => path.join(fixtureDir, name)))
        await win.waitForTimeout(250)
      }
      if (testCase.id === 'pdf-annotate') {
        await win.locator('canvas').first().waitFor({ timeout: 20000 })
        await win.waitForTimeout(600)
      }
      if (testCase.options) {
        for (const [label, value] of Object.entries(testCase.options)) {
          await fillByLabel(win, label, value)
        }
      }
      if (testCase.sign) await drawSignature(win)
      await runAndWait(win, testCase.timeout || 30000)
      const outcome = await collectOutcome(win)
      const ok = !outcome.error && (testCase.expectFile ? outcome.downloads > 0 : true) && (testCase.expectText ? Boolean(outcome.text) : true)
      results.push({ id: testCase.id, name: testCase.name, ok, ms: Date.now() - started, ...outcome })
      process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${testCase.name}${outcome.error ? ` — ${outcome.error}` : ''}\n`)
      if (!ok) {
        await win.screenshot({ path: path.join(fixtureDir, `${testCase.id}-fail.png`) }).catch(() => {})
      }
    } catch (error) {
      results.push({
        id: testCase.id,
        name: testCase.name,
        ok: false,
        ms: Date.now() - started,
        error: error instanceof Error ? error.message : String(error)
      })
      process.stdout.write(`FAIL ${testCase.name} — ${error instanceof Error ? error.message : String(error)}\n`)
      await win.screenshot({ path: path.join(fixtureDir, `${testCase.id}-fail.png`) }).catch(() => {})
    }
  }

  await app.close()
  const failed = results.filter((r) => !r.ok)
  const report = { total: results.length, passed: results.length - failed.length, failed: failed.length, results }
  fs.writeFileSync(path.join(fixtureDir, 'report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  if (failed.length) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
