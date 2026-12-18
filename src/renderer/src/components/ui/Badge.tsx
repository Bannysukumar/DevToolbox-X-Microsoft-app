import { HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export function Badge({
  className,
  variant = 'default',
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  variant?: 'default' | 'success' | 'warning' | 'muted' | 'destructive'
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
        variant === 'default' && 'bg-primary/15 text-primary',
        variant === 'success' && 'bg-[hsl(var(--success))]/15 text-[hsl(var(--success))]',
        variant === 'warning' && 'bg-[hsl(var(--warning))]/15 text-[hsl(var(--warning))]',
        variant === 'muted' && 'bg-muted text-muted-foreground',
        variant === 'destructive' && 'bg-destructive/15 text-destructive',
        className
      )}
      {...props}
    />
  )
}
