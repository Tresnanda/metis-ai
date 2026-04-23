import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export function Separator({ className, orientation = 'horizontal', ...props }: HTMLAttributes<HTMLHRElement> & {
  orientation?: 'horizontal' | 'vertical'
}) {
  return <hr className={cn('ui-separator', `ui-separator--${orientation}`, className)} {...props} />
}

