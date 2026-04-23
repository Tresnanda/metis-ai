import { Button } from '../components/ui/button'
import { FilterBar } from '../components/shared/FilterBar'
import { IndexPageLayout } from '../app/layout/templates/IndexPageLayout'
import { MetricCard } from '../components/shared/MetricCard'
import { StatusBadge } from '../components/shared/StatusBadge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'

export function OverviewPage() {
  return (
    <IndexPageLayout
      title="Overview"
      description="System-wide health, activity, and quick access into the workbench."
      actions={<Button>Refresh</Button>}
      metrics={
        <>
          <MetricCard label="Active agents" value="12" delta="+2" helper="3 changed this week" />
          <MetricCard label="Queued runs" value="8" delta="-1" helper="All within SLA" />
          <MetricCard label="Open conversations" value="24" delta="+5" helper="Last 24 hours" />
        </>
      }
      filters={
        <FilterBar
          pageKey="overview"
          title="Live activity"
          description="A lightweight landing view using the shared filter and density controls."
          searchPlaceholder="Search overview"
          filters={<StatusBadge status="ready" />}
        />
      }
    >
      <section className="surface overview-panel">
        <div className="overview-panel__header">
          <div>
            <p className="overview-panel__eyebrow">Recent items</p>
            <h3 className="overview-panel__title">System highlights</h3>
          </div>
          <StatusBadge status="ready" label="Healthy" />
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Support agent</TableCell>
              <TableCell>
                <StatusBadge status="ready" />
              </TableCell>
              <TableCell>2 minutes ago</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Doc sync</TableCell>
              <TableCell>
                <StatusBadge status="syncing" />
              </TableCell>
              <TableCell>13 minutes ago</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Customer onboarding run</TableCell>
              <TableCell>
                <StatusBadge status="running" />
              </TableCell>
              <TableCell>Running now</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
