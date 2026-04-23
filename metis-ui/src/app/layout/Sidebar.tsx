import { NavLink } from 'react-router-dom'

const MAIN_NAV = [
  { label: 'Overview', to: '/overview' },
  { label: 'Agents', to: '/agents' },
  { label: 'Tools', to: '/tools' },
  { label: 'Knowledge Bases', to: '/knowledge-bases' },
  { label: 'Runs', to: '/runs' },
  { label: 'Conversations', to: '/conversations' },
] as const

const BOTTOM_NAV = [
  { label: 'Settings', to: '/settings' },
  { label: 'Organizations', to: '/organizations' },
  { label: 'Projects', to: '/projects' },
] as const

function navClassName({ isActive }: { isActive: boolean }) {
  return ['sidebar-link', isActive ? 'sidebar-link--active' : ''].filter(Boolean).join(' ')
}

function SidebarSection({
  title,
  items,
}: {
  title: string
  items: readonly { label: string; to: string }[]
}) {
  return (
    <nav aria-label={title} className="sidebar-section">
      <p className="sidebar-section__title">{title}</p>
      <div className="sidebar-section__links">
        {items.map((item) => (
          <NavLink key={item.to} className={navClassName} to={item.to}>
            {item.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Primary">
      <div className="sidebar__brand">
        <div className="sidebar__brand-mark" aria-hidden="true" />
        <div>
          <p className="sidebar__eyebrow">Metis</p>
          <p className="sidebar__title">Workbench</p>
        </div>
      </div>

      <SidebarSection title="Main" items={MAIN_NAV} />

      <div className="sidebar__spacer" aria-hidden="true" />

      <SidebarSection title="Bottom" items={BOTTOM_NAV} />
    </aside>
  )
}

export { MAIN_NAV, BOTTOM_NAV }
