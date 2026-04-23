import { Button } from '../ui/button'
import { usePageDensity } from '../../lib/ui-prefs'
import type { Density } from '../../lib/types'
import { cn } from '../../lib/cn'

const DENSITIES: Array<{ value: Density; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'spacious', label: 'Spacious' },
]

export interface DensityToggleProps {
  pageKey: string
  className?: string
}

export function DensityToggle({ pageKey, className }: DensityToggleProps) {
  const [density, setDensity] = usePageDensity(pageKey)

  return (
    <div className={cn('density-toggle', className)} role="group" aria-label="Density">
      {DENSITIES.map((option) => (
        <Button
          key={option.value}
          size="sm"
          variant={density === option.value ? 'default' : 'ghost'}
          aria-pressed={density === option.value}
          onClick={() => setDensity(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

