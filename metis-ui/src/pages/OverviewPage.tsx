import { Link } from 'react-router-dom'
import { IndexPageLayout } from '../app/layout/templates/IndexPageLayout'
import { Button } from '../components/ui/button'
import { MetricCard } from '../components/shared/MetricCard'
import { StatusBadge } from '../components/shared/StatusBadge'
import { formatTimestamp } from '../lib/format'
import { OVERVIEW_METRICS, QUICK_ACTIONS, RECENT_ACTIVITY } from '../lib/workbench-data'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'

export function OverviewPage() {
  return (
    <IndexPageLayout
      title="Overview"
      description="System-wide health, recent activity, and direct paths into the workbench."
      actions={
        <>
          <Button variant="outline">Export snapshot</Button>
          <Button>Refresh</Button>
        </>
      }
      metrics={OVERVIEW_METRICS.map((metric) => (
        <MetricCard
          key={metric.label}
          label={metric.label}
          value={metric.value}
          delta={metric.delta}
          helper={metric.helper}
        />
      ))}
    >
      <div className="overview-dashboard">
        <section className="overview-card surface">
          <div className="overview-card__header">
            <div>
              <p className="overview-card__eyebrow">Recent activity</p>
              <h3 className="overview-card__title">What changed most recently</h3>
            </div>
            <StatusBadge status="ready" label="Healthy" />
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {RECENT_ACTIVITY.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="table-link-cell">
                      <Link className="table-link-cell__title" to={item.route}>
                        {item.title}
                      </Link>
                      <p className="table-link-cell__copy">{item.detail}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={item.status} />
                  </TableCell>
                  <TableCell>{formatTimestamp(item.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <aside className="overview-rail">
          <section className="overview-card surface">
            <div className="overview-card__header">
              <div>
                <p className="overview-card__eyebrow">Quick actions</p>
                <h3 className="overview-card__title">Jump into common flows</h3>
              </div>
            </div>

            <div className="quick-actions">
              {QUICK_ACTIONS.map((action) => (
                <Link
                  key={action.label}
                  className={`quick-actions__item ui-button ui-button--${action.tone === 'primary' ? 'default' : 'secondary'}`}
                  to={action.to}
                >
                  <span className="quick-actions__item-label">{action.label}</span>
                  <span className="quick-actions__item-copy">{action.description}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="overview-card surface">
            <div className="overview-card__header">
              <div>
                <p className="overview-card__eyebrow">Current state</p>
                <h3 className="overview-card__title">Operational summary</h3>
              </div>
            </div>

            <div className="overview-state-list">
              <div className="overview-state-list__item">
                <span>Run backlog</span>
                <StatusBadge status="queued" label="7 queued" />
              </div>
              <div className="overview-state-list__item">
                <span>Open threads</span>
                <StatusBadge status="open" label="24 active" />
              </div>
              <div className="overview-state-list__item">
                <span>Published agents</span>
                <StatusBadge status="ready" label="12 ready" />
              </div>
            </div>
          </section>
        </aside>
      </div>
    </IndexPageLayout>
  )
}
