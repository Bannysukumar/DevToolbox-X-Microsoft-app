import { useMemo, useState } from 'react'
import { FileText, Star } from 'lucide-react'
import { TOOLS } from '@shared/constants/tools'
import { useAppStore } from '@/stores/appStore'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'

interface PdfHubProps {
  onOpenTool: (toolId: string) => void
}

export function PdfHub({ onOpenTool }: PdfHubProps) {
  const [q, setQ] = useState('')
  const favorites = useAppStore((s) => s.favorites)
  const toggleFavorite = useAppStore((s) => s.toggleFavorite)
  const online = useAppStore((s) => s.online)
  const tools = useMemo(() => {
    const query = q.trim().toLowerCase()
    return TOOLS.filter((tool) => tool.category === 'pdf').filter((tool) => {
      if (!query) return true
      return (
        tool.name.toLowerCase().includes(query) ||
        tool.description.toLowerCase().includes(query) ||
        tool.keywords.some((keyword) => keyword.includes(query))
      )
    })
  }, [q])

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-6 shadow-soft">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/15 p-2 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">PDF Tools</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Merge, split, compress, convert, sign, OCR, and organize PDFs on this device. Built-in engines cover the local toolkit; optional system engines are reported when installed.
            </p>
            <div className="mt-3">
              <Badge variant="muted">{tools.length} PDF utilities</Badge>
            </div>
          </div>
        </div>
      </div>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter PDF tools…" className="max-w-md" />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => {
          const disabled = Boolean(tool.requiresInternet && !online)
          return (
            <div key={tool.id} className="surface-card group relative p-4">
              <button
                className="absolute right-3 top-3 text-muted-foreground hover:text-primary"
                onClick={() => toggleFavorite(tool.id)}
                title="Toggle favorite"
              >
                <Star className={`h-4 w-4 ${favorites.includes(tool.id) ? 'fill-primary text-primary' : ''}`} />
              </button>
              <button disabled={disabled} onClick={() => onOpenTool(tool.id)} className="w-full pr-6 text-left disabled:opacity-50">
                <div className="mb-1 flex items-center gap-2">
                  <div className="font-medium">{tool.name}</div>
                  {tool.requiresInternet && <Badge variant="warning">Online</Badge>}
                </div>
                <div className="text-sm text-muted-foreground">{tool.description}</div>
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
