import { Badge } from '../ui/badge'
import { cn } from '../../lib/cn'

type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

const STATUS_TONES: Record<string, StatusTone> = {
  ready: 'success',
  active: 'success',
  succeeded: 'success',
  open: 'info',
  syncing: 'warning',
  queued: 'warning',
  running: 'info',
  draft: 'neutral',
  archived: 'neutral',
  resolved: 'neutral',
  cancelled: 'neutral',
  failed: 'danger',
  error: 'danger',
}

export interface StatusBadgeProps {
  status: string
  label?: string
  className?: string
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const tone = STATUS_TONES[status.toLowerCase()] ?? 'neutral'

  return (
    <Badge className={cn('status-badge', `status-badge--${tone}`, className)}>
      {label ?? status}
    </Badge>
  )
}

