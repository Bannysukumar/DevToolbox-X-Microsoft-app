import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { Canvas, PencilBrush } from 'fabric'
import { renderPdfPages } from '@/utils/pdfRender'

export interface PdfAnnotatorHandle {
  exportPng: () => Promise<Uint8Array | undefined>
}

interface PdfAnnotatorProps {
  pdfBytes?: Uint8Array
  password?: string
  page?: string
}

export const PdfAnnotator = forwardRef<PdfAnnotatorHandle, PdfAnnotatorProps>(function PdfAnnotator(
  { pdfBytes, password, page },
  ref
) {
  const canvasEl = useRef<HTMLCanvasElement>(null)
  const fabricRef = useRef<Canvas | null>(null)

  useImperativeHandle(ref, () => ({
    exportPng: async () => {
      const canvas = fabricRef.current
      if (!canvas) return undefined
      const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 1 })
      const base64 = dataUrl.split(',')[1]
      if (!base64) return undefined
      const binary = atob(base64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      return bytes
    }
  }))

  useEffect(() => {
    let cancelled = false
    const element = canvasEl.current
    if (!element || !pdfBytes) return

    const start = async () => {
      const pageNumber = Math.max(1, Number(page || '1') || 1)
      const rendered = await renderPdfPages(pdfBytes, {
        password,
        scale: 1.15,
        maxPages: pageNumber,
        mime: 'image/png'
      })
      const preview = rendered[pageNumber - 1] || rendered[rendered.length - 1]
      if (!preview || cancelled || !canvasEl.current) return
      fabricRef.current?.dispose()
      const canvas = new Canvas(canvasEl.current, {
        width: preview.width,
        height: preview.height,
        isDrawingMode: true,
        backgroundColor: '#ffffff'
      })
      const brush = new PencilBrush(canvas)
      brush.color = '#dc2626'
      brush.width = 3
      canvas.freeDrawingBrush = brush
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error('Could not load the PDF page preview'))
        img.src = preview.dataUrl
      })
      if (cancelled) {
        canvas.dispose()
        return
      }
      canvas.backgroundImage = undefined
      const ctx = canvas.getContext()
      ctx.drawImage(image, 0, 0, preview.width, preview.height)
      canvas.requestRenderAll()
      fabricRef.current = canvas
    }

    void start()
    return () => {
      cancelled = true
      fabricRef.current?.dispose()
      fabricRef.current = null
    }
  }, [pdfBytes, password, page])

  if (!pdfBytes) {
    return <div className="text-sm text-muted-foreground">Choose a PDF to annotate the selected page.</div>
  }

  return (
    <div className="space-y-2">
      <div className="text-sm text-muted-foreground">Draw on the page. Marks are stamped into the PDF.</div>
      <canvas ref={canvasEl} className="max-w-full rounded-md border border-border bg-white" />
    </div>
  )
})
