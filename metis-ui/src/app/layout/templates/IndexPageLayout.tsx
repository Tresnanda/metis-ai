import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'

export interface IndexPageLayoutProps {
  title: string
  description?: string
  actions?: ReactNode
  filters?: ReactNode
  metrics?: ReactNode
  children?: ReactNode
  className?: string
}

export function IndexPageLayout({
  title,
  description,
  actions,
  filters,
  metrics,
  children,
  className,
}: IndexPageLayoutProps) {
  return (
    <div className={cn('page-layout page-layout--index', className)}>
      <header className="page-layout__hero surface">
        <div>
          <p className="page-layout__eyebrow">Index page</p>
          <h2 className="page-layout__title">{title}</h2>
          {description ? <p className="page-layout__description">{description}</p> : null}
        </div>
        {actions ? <div className="page-layout__actions">{actions}</div> : null}
      </header>

      {metrics ? <section className="page-layout__metrics">{metrics}</section> : null}
      {filters ? <section className="page-layout__filters">{filters}</section> : null}
      {children ? <section className="page-layout__body">{children}</section> : null}
    </div>
  )
}

