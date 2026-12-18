import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/utils/cn'

interface SplitEditorProps {
  input: string
  output: string
  onInputChange: (value: string) => void
  inputLabel?: string
  outputLabel?: string
  error?: string
  outputReadonly?: boolean
  className?: string
}

export function SplitEditor({
  input,
  output,
  onInputChange,
  inputLabel = 'Input',
  outputLabel = 'Output',
  error,
  outputReadonly = true,
  className
}: SplitEditorProps) {
  return (
    <div className={cn('grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2', className)}>
      <div className="flex min-h-0 flex-col gap-2">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{inputLabel}</div>
        <Textarea
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          className="min-h-[320px] flex-1 resize-none"
          placeholder="Paste or type input…"
          spellCheck={false}
        />
        {error && <div className="text-sm text-destructive">{error}</div>}
      </div>
      <div className="flex min-h-0 flex-col gap-2">
        <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{outputLabel}</div>
        <Textarea
          value={output}
          readOnly={outputReadonly}
          className="min-h-[320px] flex-1 resize-none"
          placeholder="Output will appear here…"
          spellCheck={false}
        />
      </div>
    </div>
  )
}
