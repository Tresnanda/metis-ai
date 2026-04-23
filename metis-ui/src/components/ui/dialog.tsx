import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Dialog({
  open,
  className,
  children,
}: {
  open?: boolean
  className?: string
  children: ReactNode
}) {
  if (!open) {
    return null
  }

  return <div className={cn('ui-dialog', className)}>{children}</div>
}

export function DialogOverlay({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-dialog__overlay', className)} {...props} />
}

export function DialogContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-dialog__content', className)} {...props} />
}

export function DialogTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('ui-dialog__title', className)} {...props} />
}

export function DialogDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('ui-dialog__description', className)} {...props} />
}

export function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-dialog__footer', className)} {...props} />
}

