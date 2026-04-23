import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'

export interface InspectorLayoutProps {
  title?: string
  description?: string
  inspectorTitle?: string
  inspector?: ReactNode
  children?: ReactNode
  className?: string
}

export function InspectorLayout({
  title,
  description,
  inspectorTitle = 'Inspector',
  inspector,
  children,
  className,
}: InspectorLayoutProps) {
  return (
    <div className={cn('page-layout page-layout--inspector', className)}>
      {(title || description) ? (
        <header className="page-layout__hero surface">
          <div>
            <p className="page-layout__eyebrow">Inspector page</p>
            {title ? <h2 className="page-layout__title">{title}</h2> : null}
            {description ? <p className="page-layout__description">{description}</p> : null}
          </div>
        </header>
      ) : null}

      <div className="inspector-layout">
        <section className="inspector-layout__main surface">{children}</section>
        <aside className="inspector-layout__panel surface">
          <p className="inspector-layout__title">{inspectorTitle}</p>
          {inspector}
        </aside>
      </div>
    </div>
  )
}

