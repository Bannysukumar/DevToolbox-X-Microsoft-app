import { ReactNode } from 'react'
import { Copy, Download, Star, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useAppStore, copyText } from '@/stores/appStore'
import { toast } from '@/components/ui/Toast'
import { TOOLS } from '@shared/constants/tools'
import { cn } from '@/utils/cn'

interface ToolShellProps {
  toolId: string
  children: ReactNode
  output?: string
  onReset?: () => void
  status?: 'idle' | 'success' | 'error' | 'loading'
  statusText?: string
  className?: string
}

export function ToolShell({
  toolId,
  children,
  output,
  onReset,
  status = 'idle',
  statusText,
  className
}: ToolShellProps) {
  const tool = TOOLS.find((t) => t.id === toolId)
  const favorites = useAppStore((s) => s.favorites)
  const toggleFavorite = useAppStore((s) => s.toggleFavorite)
  const isFavorite = favorites.includes(toolId)

  const handleCopy = async () => {
    if (!output) {
      toast('Nothing to copy', { kind: 'error' })
      return
    }
    const ok = await copyText(output)
    toast(ok ? 'Copied to clipboard' : 'Copy failed', { kind: ok ? 'success' : 'error' })
  }

  const handleDownload = async () => {
    if (!output) {
      toast('Nothing to download', { kind: 'error' })
      return
    }
    if (window.electronAPI?.saveFileDialog) {
      const result = await window.electronAPI.saveFileDialog(`${toolId}-output.txt`, output)
      if (!result.canceled) toast('Saved successfully', { kind: 'success' })
    } else {
      const blob = new Blob([output], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${toolId}-output.txt`
      a.click()
      URL.revokeObjectURL(url)
      toast('Downloaded', { kind: 'success' })
    }
  }

  return (
    <div className={cn('tool-panel animate-fade-in', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl font-semibold tracking-tight">{tool?.name || toolId}</h1>
            {tool?.requiresInternet && <Badge variant="warning">Online</Badge>}
            {status === 'success' && <Badge variant="success">{statusText || 'Ready'}</Badge>}
            {status === 'error' && <Badge variant="destructive">{statusText || 'Error'}</Badge>}
            {status === 'loading' && <Badge variant="muted">Working…</Badge>}
          </div>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{tool?.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => toggleFavorite(toolId)}
            title={isFavorite ? 'Remove favorite' : 'Add favorite'}
          >
            <Star className={cn('h-4 w-4', isFavorite && 'fill-primary text-primary')} />
          </Button>
          {onReset && (
            <Button variant="outline" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleCopy}>
            <Copy className="h-3.5 w-3.5" />
            Copy
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}
