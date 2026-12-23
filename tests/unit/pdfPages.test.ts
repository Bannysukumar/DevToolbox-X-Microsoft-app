import { describe, expect, it } from 'vitest'
import { PDFDocument } from '@cantoo/pdf-lib'
import { parsePageOrder, parsePageSelection } from '../../src/renderer/src/utils/pdfPages'

describe('PDF page helpers', () => {
  it('parses page ranges and order lists', () => {
    expect(parsePageSelection('1-3,5', 6)).toEqual([0, 1, 2, 4])
    expect(parsePageOrder('3,1,2', 4)).toEqual([2, 0, 1])
  })

  it('merges and splits PDF documents locally', async () => {
    const first = await PDFDocument.create()
    first.addPage([300, 400])
    const second = await PDFDocument.create()
    second.addPage([320, 420])
    second.addPage([320, 420])

    const merged = await PDFDocument.create()
    const a = await merged.copyPages(first, first.getPageIndices())
    const b = await merged.copyPages(second, second.getPageIndices())
    ;[...a, ...b].forEach((page) => merged.addPage(page))
    const mergedBytes = await merged.save()
    const loaded = await PDFDocument.load(mergedBytes)
    expect(loaded.getPageCount()).toBe(3)

    const split = await PDFDocument.create()
    const pages = await split.copyPages(loaded, [1, 2])
    pages.forEach((page) => split.addPage(page))
    expect((await PDFDocument.load(await split.save())).getPageCount()).toBe(2)
  })
})
