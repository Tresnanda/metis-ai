import { Link } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { MetricCard } from '../../components/shared/MetricCard'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { formatTimestamp } from '../../lib/format'
import { PROJECTS } from '../../lib/workbench-data'

export function ProjectsPage() {
  return (
    <IndexPageLayout
      title="Projects"
      description="Project-level context for environments, owners, and current deployment state."
      actions={<Link className="ui-button ui-button--outline" to="/settings">Back to settings</Link>}
      metrics={[
        <MetricCard key="count" label="Projects" value={PROJECTS.length} />,
        <MetricCard key="production" label="Production" value={PROJECTS.filter((project) => project.environment === 'Production').length} />,
        <MetricCard key="draft" label="Draft / Syncing" value={PROJECTS.filter((project) => project.status !== 'ready').length} />,
      ]}
    >
      <section className="surface table-card">
        <div className="table-card__header">
          <div>
            <p className="table-card__eyebrow">Environments</p>
            <h3 className="table-card__title">Project records</h3>
          </div>
          <Button variant="secondary">Create project</Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Project</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Environment</TableHead>
              <TableHead>Organization</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {PROJECTS.map((project) => (
              <TableRow key={project.id}>
                <TableCell>
                  <div className="table-link-cell">
                    <strong>{project.name}</strong>
                    <p className="table-link-cell__copy">{project.region}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={project.status} />
                </TableCell>
                <TableCell>{project.environment}</TableCell>
                <TableCell>{project.organization}</TableCell>
                <TableCell>{project.owner}</TableCell>
                <TableCell>{formatTimestamp(project.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
