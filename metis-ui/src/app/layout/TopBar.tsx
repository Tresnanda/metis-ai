import { useLocation } from 'react-router-dom'

const TITLE_BY_PATH: Record<string, string> = {
  '/overview': 'Overview',
  '/agents': 'Agents',
  '/tools': 'Tools',
  '/knowledge-bases': 'Knowledge Bases',
  '/runs': 'Runs',
  '/conversations': 'Conversations',
  '/settings': 'Settings',
  '/organizations': 'Organizations',
  '/projects': 'Projects',
}

function getTopBarTitle(pathname: string) {
  const exactMatch = TITLE_BY_PATH[pathname]

  if (exactMatch) {
    return exactMatch
  }

  const [basePath] = pathname.split('/').filter(Boolean)

  return TITLE_BY_PATH[`/${basePath ?? 'overview'}`] ?? 'Overview'
}

export function TopBar() {
  const location = useLocation()
  const title = getTopBarTitle(location.pathname)

  return (
    <header className="topbar">
      <div>
        <p className="topbar__eyebrow">Route group</p>
        <h1 className="topbar__title">{title}</h1>
      </div>

      <div className="topbar__status" aria-label="App status">
        <span className="topbar__status-dot" aria-hidden="true" />
        Unified shell active
      </div>
    </header>
  )
}
