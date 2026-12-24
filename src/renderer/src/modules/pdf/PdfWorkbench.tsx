import { useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { toast } from '@/components/ui/Toast'
import { useAppStore } from '@/stores/appStore'
import { runPdfTool, type PdfInputFile, type PdfJobOptions, type PdfJobResult } from '@/utils/pdfEngine'
import { downloadBlob } from '@/utils/pdfPages'
import { PdfAnnotator, type PdfAnnotatorHandle } from './PdfAnnotator'

const ACCEPT: Record<string, string> = {
  'word-to-pdf': '.doc,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'excel-to-pdf': '.xls,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'powerpoint-to-pdf': '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'jpg-to-pdf': 'image/jpeg,image/png,image/webp,image/bmp,image/gif,image/tiff,.jpg,.jpeg,.png,.webp,.bmp,.gif,.tif,.tiff',
  'pdf-scan': 'image/jpeg,image/png,image/webp,image/bmp,.jpg,.jpeg,.png,.webp,.bmp',
  'html-to-pdf': '.html,.htm,text/html',
  'markdown-to-pdf': '.md,text/markdown,text/plain',
  'text-to-pdf': '.txt,text/plain',
  'csv-to-pdf': '.csv,text/csv',
  'json-to-pdf': '.json,application/json',
  'pdf-add-image': 'application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
  'pdf-attachments': '*/*',
  'svg-to-pdf': 'image/svg+xml,.svg',
  'bmp-to-pdf': 'image/bmp,.bmp',
  'tiff-to-pdf': 'image/tiff,.tif,.tiff',
  'heic-to-pdf': 'image/heic,.heic,.heif',
  'png-to-pdf': 'image/png,.png',
  'webp-to-pdf': 'image/webp,.webp',
  'cbz-to-pdf': '.cbz,application/zip',
  'xml-to-pdf': '.xml,text/xml,application/xml',
  'rtf-to-pdf': '.rtf,application/rtf,text/rtf',
  'email-to-pdf': '.eml,message/rfc822,text/plain',
  'odt-to-pdf': '.odt,application/vnd.oasis.opendocument.text',
  'ods-to-pdf': '.ods,application/vnd.oasis.opendocument.spreadsheet',
  'odp-to-pdf': '.odp,application/vnd.oasis.opendocument.presentation',
  'epub-to-pdf': '.epub,application/epub+zip',
  'fb2-to-pdf': '.fb2,text/xml',
  'xps-to-pdf': '.xps,.oxps',
  'odg-to-pdf': '.odg',
  'pages-to-pdf': '.pages',
  'pub-to-pdf': '.pub',
  'vsd-to-pdf': '.vsd,.vsdx',
  'psd-to-pdf': '.psd',
  'mobi-to-pdf': '.mobi,.azw',
  'wpd-to-pdf': '.wpd',
  'wps-to-pdf': '.wps'
}

const MULTI_FILE_TOOLS = ['pdf-merge', 'jpg-to-pdf', 'pdf-scan', 'pdf-compare', 'pdf-alternate-merge', 'pdf-overlay', 'pdf-add-image', 'pdfs-to-zip', 'pdf-attachments', 'pdf-duplex-collate']
const NO_FILE_TOOLS = ['html-to-pdf', 'pdf-engines']

export function PdfWorkbench() {
  const toolId = useAppStore((s) => s.activeToolId) || 'pdf-merge'
  const record = useAppStore((s) => s.recordOperation)
  const [files, setFiles] = useState<PdfInputFile[]>([])
  const [options, setOptions] = useState<PdfJobOptions>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PdfJobResult | null>(null)
  const [scans, setScans] = useState<PdfInputFile[]>([])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const annotatorRef = useRef<PdfAnnotatorHandle>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const drawing = useRef(false)

  const accept = ACCEPT[toolId] || 'application/pdf,.pdf'
  const multiple = MULTI_FILE_TOOLS.includes(toolId)
  const needsFile = !NO_FILE_TOOLS.includes(toolId)

  useEffect(() => {
    setFiles([])
    setOptions({})
    setResult(null)
    setError('')
    setScans([])
  }, [toolId])

  const setOpt = (key: keyof PdfJobOptions, value: string) => setOptions((prev) => ({ ...prev, [key]: value }))

  const onFiles = async (list: FileList | File[]) => {
    const next: PdfInputFile[] = []
    for (const file of Array.from(list)) {
      next.push({ name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) })
    }
    setFiles((prev) => (multiple ? [...prev, ...next] : next.slice(0, 1)))
  }

  const signaturePng = async (): Promise<Uint8Array | undefined> => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) return undefined
    return new Uint8Array(await blob.arrayBuffer())
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Camera unavailable', { kind: 'error' })
    }
  }

  const captureScan = async () => {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) return
    const bytes = new Uint8Array(await blob.arrayBuffer())
    setScans((prev) => [...prev, { name: `scan-${prev.length + 1}.jpg`, type: 'image/jpeg', bytes }])
  }

  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const output = await runPdfTool(toolId, files, options, {
        signaturePng: toolId === 'pdf-sign' ? await signaturePng() : undefined,
        annotationPng: toolId === 'pdf-annotate' ? await annotatorRef.current?.exportPng() : undefined,
        scans
      })
      setResult(output)
      record()
      toast(output.message || 'PDF task complete', { kind: 'success' })
    } catch (err) {
      const message = err instanceof Error
        ? err.message
        : typeof err === 'string' && err.trim()
          ? err
          : 'PDF task failed'
      setError(message)
      toast(message, { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const optionFields = useMemo(() => {
    const fields: { key: keyof PdfJobOptions; label: string; placeholder?: string; area?: boolean }[] = []
    if (['pdf-split', 'pdf-rotate', 'pdf-organize', 'pdf-extract-pages', 'pdf-remove-pages', 'pdf-duplicate', 'pdf-filter-rotation', 'pdf-rotate-custom'].includes(toolId)) {
      fields.push({ key: 'pages', label: 'Pages', placeholder: 'e.g. 1-3,5 or leave blank for all' })
    }
    if (toolId === 'pdf-split') fields.push({ key: 'order', label: 'Mode', placeholder: 'extract or separate' })
    if (toolId === 'pdf-organize') fields.push({ key: 'order', label: 'Page order', placeholder: '3,1,2,4' })
    if (toolId === 'pdf-rotate' || toolId === 'pdf-filter-rotation' || toolId === 'pdf-rotate-custom') {
      fields.push({ key: 'rotate', label: 'Degrees', placeholder: toolId === 'pdf-filter-rotation' ? '0' : '90' })
    }
    if (toolId === 'pdf-compress') fields.push({ key: 'quality', label: 'JPEG quality', placeholder: '0.62' })
    if (toolId === 'pdf-crop') fields.push({ key: 'margins', label: 'Margin (pt)', placeholder: '36' })
    if (['pdf-unlock', 'pdf-protect', 'pdf-merge', 'pdf-split', 'pdf-remove-restrictions'].includes(toolId)) {
      fields.push({ key: 'password', label: 'Current password', placeholder: 'If the PDF is locked' })
    }
    if (toolId === 'pdf-protect') fields.push({ key: 'newPassword', label: 'New password' })
    if (['pdf-watermark', 'pdf-edit', 'pdf-header-footer', 'pdf-stamp', 'pdf-bates', 'pdf-metadata', 'text-to-pdf', 'markdown-to-pdf', 'pdf-filter-text', 'pdf-auto-redact', 'pdf-form-creator', 'pdf-edit-attachments'].includes(toolId)) {
      fields.push({ key: 'text', label: 'Text' })
    }
    if (toolId === 'pdf-header-footer' || toolId === 'pdf-metadata') {
      fields.push({ key: 'fields', label: toolId === 'pdf-metadata' ? 'Metadata lines' : 'Footer', placeholder: toolId === 'pdf-metadata' ? 'author=Name' : 'Page footer', area: toolId === 'pdf-metadata' })
    }
    if (toolId === 'pdf-nup' || toolId === 'pdf-resize' || toolId === 'pdf-stamp' || toolId === 'pdf-add-image' || toolId === 'pdf-fix-size') {
      fields.push({ key: 'size', label: toolId === 'pdf-resize' || toolId === 'pdf-fix-size' ? 'Page size' : 'Size', placeholder: toolId === 'pdf-nup' ? '2 or 4' : toolId === 'pdf-resize' || toolId === 'pdf-fix-size' ? 'a4' : '28' })
    }
    if (toolId === 'pdf-overlay') fields.push({ key: 'opacity', label: 'Opacity', placeholder: '0.45' })
    if (['markdown-to-pdf', 'csv-to-pdf', 'json-to-pdf', 'text-to-pdf'].includes(toolId)) {
      fields.push({ key: 'html', label: 'Content', area: true })
    }
    if (toolId === 'pdf-watermark') {
      fields.push({ key: 'opacity', label: 'Opacity', placeholder: '0.18' })
      fields.push({ key: 'size', label: 'Font size', placeholder: '48' })
    }
    if (['pdf-edit', 'pdf-sign', 'pdf-redact', 'pdf-stamp', 'pdf-add-image', 'pdf-annotate', 'pdf-form-creator'].includes(toolId)) {
      fields.push({ key: 'page', label: 'Page', placeholder: '1' })
      fields.push({ key: 'x', label: 'X', placeholder: '72' })
      fields.push({ key: 'y', label: 'Y', placeholder: '72' })
    }
    if (toolId === 'pdf-blank-page' || toolId === 'pdf-bates') {
      fields.push({ key: 'page', label: toolId === 'pdf-bates' ? 'Start number' : 'Insert after page', placeholder: '1' })
    }
    if (toolId === 'pdf-edit') fields.push({ key: 'size', label: 'Font size', placeholder: '14' })
    if (toolId === 'pdf-redact') fields.push({ key: 'redact', label: 'Redact box %', placeholder: '10,10,40,8' })
    if (toolId === 'pdf-forms') fields.push({ key: 'fields', label: 'Field values', placeholder: 'name=value', area: true })
    if (toolId === 'html-to-pdf') {
      fields.push({ key: 'url', label: 'Webpage URL', placeholder: 'https://example.com' })
      fields.push({ key: 'html', label: 'HTML', area: true })
    }
    if (['pdf-split-every', 'pdf-posterize', 'pdf-scale', 'pdf-adjust-colors'].includes(toolId)) {
      fields.push({ key: 'size', label: toolId === 'pdf-split-every' ? 'Pages per file' : toolId === 'pdf-posterize' ? 'Grid size' : toolId === 'pdf-scale' ? 'Scale factor' : 'Brightness', placeholder: toolId === 'pdf-scale' ? '1.0' : '2' })
    }
    if (['pdf-add-bookmark', 'pdf-page-labels', 'pdf-timestamp'].includes(toolId)) {
      fields.push({ key: 'text', label: toolId === 'pdf-add-bookmark' ? 'Bookmark title' : toolId === 'pdf-page-labels' ? 'Label prefix' : 'Timestamp text' })
    }
    if (toolId === 'pdf-add-bookmark') fields.push({ key: 'page', label: 'Page', placeholder: '1' })
    if (toolId === 'pdf-permissions') {
      fields.push({ key: 'newPassword', label: 'New password' })
      fields.push({ key: 'fields', label: 'Restrictions', placeholder: 'noprint,nocopy,nomodify' })
    }
    if (['pdf-linearize', 'pdf-validate', 'pdf-inspect-json', 'pdf-optimize', 'pdf-decompress', 'pdf-unlock-forms'].includes(toolId)) {
      fields.push({ key: 'password', label: 'Current password', placeholder: 'If the PDF is locked' })
    }
    if (toolId === 'xml-to-pdf') fields.push({ key: 'html', label: 'XML content', area: true })
    return fields
  }, [toolId])

  return (
    <ToolShell
      toolId={toolId}
      output={result?.text}
      status={busy ? 'loading' : error ? 'error' : result ? 'success' : 'idle'}
      statusText={error || result?.message}
      onReset={() => {
        setFiles([])
        setOptions({})
        setResult(null)
        setError('')
        setScans([])
      }}
    >
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          {needsFile && (
            <label
              className="flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                void onFiles(e.dataTransfer.files)
              }}
            >
              <div className="font-medium">Drop files here or click to browse</div>
              <div className="mt-1 text-xs text-muted-foreground">{multiple ? 'Multiple files supported' : 'One file at a time'}</div>
              <input
                type="file"
                className="hidden"
                accept={accept}
                multiple={multiple}
                onChange={(e) => e.target.files && void onFiles(e.target.files)}
              />
            </label>
          )}

          {files.length > 0 && (
            <div className="space-y-2">
              {files.map((file, index) => (
                <div key={`${file.name}-${index}`} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <span className="truncate">{file.name}</span>
                  <button className="text-xs text-muted-foreground" onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {optionFields.map((field) => (
              <label key={field.key} className={field.area ? 'md:col-span-2 space-y-1 text-sm' : 'space-y-1 text-sm'}>
                <span className="text-muted-foreground">{field.label}</span>
                {field.area ? (
                  <Textarea value={options[field.key] || ''} onChange={(e) => setOpt(field.key, e.target.value)} placeholder={field.placeholder} />
                ) : (
                  <Input value={options[field.key] || ''} onChange={(e) => setOpt(field.key, e.target.value)} placeholder={field.placeholder} />
                )}
              </label>
            ))}
          </div>

          {toolId === 'pdf-annotate' && (
            <PdfAnnotator ref={annotatorRef} pdfBytes={files[0]?.bytes} password={options.password} page={options.page} />
          )}

          {toolId === 'pdf-sign' && (
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">Draw your signature</div>
              <canvas
                ref={canvasRef}
                width={480}
                height={160}
                className="w-full rounded-md border border-border bg-white"
                onMouseDown={(e) => {
                  drawing.current = true
                  const ctx = canvasRef.current?.getContext('2d')
                  if (!ctx) return
                  ctx.strokeStyle = '#111'
                  ctx.lineWidth = 2
                  ctx.beginPath()
                  ctx.moveTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY)
                }}
                onMouseMove={(e) => {
                  if (!drawing.current) return
                  const ctx = canvasRef.current?.getContext('2d')
                  if (!ctx) return
                  ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY)
                  ctx.stroke()
                }}
                onMouseUp={() => {
                  drawing.current = false
                }}
              />
            </div>
          )}

          {toolId === 'pdf-scan' && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => void startCamera()}>Start camera</Button>
                <Button variant="outline" size="sm" onClick={() => void captureScan()}>Capture page</Button>
              </div>
              <video ref={videoRef} className="w-full rounded-md border border-border bg-black" muted playsInline />
              <div className="text-xs text-muted-foreground">{scans.length} captured page(s)</div>
            </div>
          )}

          <Button onClick={() => void run()} disabled={busy}>
            {busy ? 'Working…' : 'Run tool'}
          </Button>
          {error && <div className="text-sm text-destructive">{error}</div>}
        </div>

        <div className="space-y-3">
          {result?.previews && result.previews.length > 0 && (
            <div className="grid gap-2 md:grid-cols-2">
              {result.previews.map((src) => (
                <img key={src.slice(0, 40)} src={src} alt="PDF preview" className="rounded-md border border-border" />
              ))}
            </div>
          )}
          {result?.text && (
            <Textarea readOnly value={result.text} className="min-h-[240px]" />
          )}
          {result?.files.map((file) => (
            <div key={file.name} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <div>
                <div className="text-sm font-medium">{file.name}</div>
                <div className="text-xs text-muted-foreground">{Math.round(file.bytes.length / 1024)} KB</div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => downloadBlob(file.bytes, file.name, file.mime)}>
                Download
              </Button>
            </div>
          ))}
        </div>
      </div>
    </ToolShell>
  )
}
