import { Outlet, Navigate, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

const DEFAULT_ROUTE = '/overview'

export function AppShell() {
  const location = useLocation()

  if (location.pathname === '/') {
    return <Navigate replace to={DEFAULT_ROUTE} />
  }

  return (
    <div className="app-shell">
      <Sidebar />

      <div className="app-shell__main">
        <TopBar />

        <main className="app-shell__content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
