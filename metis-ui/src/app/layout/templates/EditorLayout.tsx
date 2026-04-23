import type { ReactNode } from 'react'
import { cn } from '../../../lib/cn'

export interface EditorLayoutProps {
  title: string
  description?: string
  toolbar?: ReactNode
  sidebar?: ReactNode
  children?: ReactNode
  className?: string
}

export function EditorLayout({ title, description, toolbar, sidebar, children, className }: EditorLayoutProps) {
  return (
    <div className={cn('page-layout page-layout--editor', className)}>
      <header className="page-layout__hero surface">
        <div>
          <p className="page-layout__eyebrow">Editor page</p>
          <h2 className="page-layout__title">{title}</h2>
          {description ? <p className="page-layout__description">{description}</p> : null}
        </div>
        {toolbar ? <div className="page-layout__actions">{toolbar}</div> : null}
      </header>

      <div className="editor-layout">
        <section className="editor-layout__main surface">{children}</section>
        {sidebar ? <aside className="editor-layout__sidebar surface">{sidebar}</aside> : null}
      </div>
    </div>
  )
}

