import { cn } from '../../lib/cn'

export interface MetricCardProps {
  label: string
  value: string | number
  delta?: string
  helper?: string
  className?: string
}

export function MetricCard({ label, value, delta, helper, className }: MetricCardProps) {
  return (
    <article className={cn('metric-card surface', className)}>
      <p className="metric-card__label">{label}</p>
      <div className="metric-card__value-row">
        <p className="metric-card__value">{value}</p>
        {delta ? <span className="metric-card__delta">{delta}</span> : null}
      </div>
      {helper ? <p className="metric-card__helper">{helper}</p> : null}
    </article>
  )
}

