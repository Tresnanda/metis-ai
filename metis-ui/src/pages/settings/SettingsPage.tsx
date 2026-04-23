import { Link } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { MetricCard } from '../../components/shared/MetricCard'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { ORGANIZATIONS, PROJECTS } from '../../lib/workbench-data'

export function SettingsPage() {
  return (
    <IndexPageLayout
      title="Settings"
      description="Workspace-level preferences, navigation context, and links into the organization/project administration pages."
      actions={
        <>
          <Button variant="outline">Reset layout</Button>
          <Button>Save settings</Button>
        </>
      }
      metrics={[
        <MetricCard key="workspace" label="Workspace" value="Metis Workbench" helper="Shared app shell defaults." />,
        <MetricCard key="organizations" label="Organizations" value={ORGANIZATIONS.length} helper="Connected org records." />,
        <MetricCard key="projects" label="Projects" value={PROJECTS.length} helper="Linked project environments." />,
      ]}
    >
      <div className="settings-grid">
        <section className="surface settings-card">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Workspace defaults</p>
              <h3 className="detail-panel__title">Presentation and routing</h3>
            </div>
            <StatusBadge status="ready" label="Active" />
          </div>

          <div className="settings-stack">
            <div className="detail-meta">
              <span>Organization</span>
              <strong>Metis Labs</strong>
            </div>
            <div className="detail-meta">
              <span>Theme</span>
              <strong>Light with cream-cloud tokens</strong>
            </div>
            <div className="detail-meta">
              <span>Table density</span>
              <strong>Comfortable by default</strong>
            </div>
          </div>

          <div className="detail-actions">
            <Link className="ui-button ui-button--outline" to="/organizations">
              Manage organizations
            </Link>
            <Link className="ui-button ui-button--secondary" to="/projects">
              View projects
            </Link>
          </div>
        </section>

        <section className="surface settings-card">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Navigation context</p>
              <h3 className="detail-panel__title">Bottom rail destinations</h3>
            </div>
          </div>

          <div className="settings-nav-list">
            <Link className="settings-nav-list__item" to="/organizations">
              <span>Organizations</span>
              <p>Control which org records back the workbench.</p>
            </Link>
            <Link className="settings-nav-list__item" to="/projects">
              <span>Projects</span>
              <p>Inspect the active project environments and owners.</p>
            </Link>
          </div>
        </section>
      </div>
    </IndexPageLayout>
  )
}
