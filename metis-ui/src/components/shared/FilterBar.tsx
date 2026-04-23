import type { ReactNode } from 'react'
import { DensityToggle } from './DensityToggle'
import { Input } from '../ui/input'
import { cn } from '../../lib/cn'

export interface FilterBarProps {
  title?: string
  description?: string
  pageKey?: string
  searchValue?: string
  searchPlaceholder?: string
  onSearchChange?: (value: string) => void
  filters?: ReactNode
  actions?: ReactNode
  className?: string
}

export function FilterBar({
  title,
  description,
  pageKey,
  searchValue,
  searchPlaceholder = 'Search',
  onSearchChange,
  filters,
  actions,
  className,
}: FilterBarProps) {
  return (
    <section className={cn('filter-bar surface', className)}>
      <div className="filter-bar__header">
        <div>
          {title ? <h2 className="filter-bar__title">{title}</h2> : null}
          {description ? <p className="filter-bar__description">{description}</p> : null}
        </div>
        <div className="filter-bar__header-actions">
          {pageKey ? <DensityToggle pageKey={pageKey} /> : null}
          {actions}
        </div>
      </div>

      <div className="filter-bar__controls">
        <Input
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(event) => onSearchChange?.(event.target.value)}
        />

        {filters}

        <div className="filter-bar__spacer" aria-hidden="true" />
      </div>
    </section>
  )
}
