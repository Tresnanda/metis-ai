import { Link } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { MetricCard } from '../../components/shared/MetricCard'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { formatTimestamp } from '../../lib/format'
import { ORGANIZATIONS } from '../../lib/workbench-data'

export function OrganizationsPage() {
  return (
    <IndexPageLayout
      title="Organizations"
      description="Baseline organization records and the routing context that links back to settings and projects."
      actions={<Link className="ui-button ui-button--outline" to="/settings">Back to settings</Link>}
      metrics={[
        <MetricCard key="count" label="Organizations" value={ORGANIZATIONS.length} />,
        <MetricCard key="members" label="Members" value={ORGANIZATIONS.reduce((total, org) => total + org.members, 0)} />,
        <MetricCard key="projects" label="Projects" value={ORGANIZATIONS.reduce((total, org) => total + org.projects, 0)} />,
      ]}
    >
      <section className="surface table-card">
        <div className="table-card__header">
          <div>
            <p className="table-card__eyebrow">Directory</p>
            <h3 className="table-card__title">Organization records</h3>
          </div>
          <Button variant="secondary">Invite member</Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organization</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Members</TableHead>
              <TableHead>Projects</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ORGANIZATIONS.map((organization) => (
              <TableRow key={organization.id}>
                <TableCell>
                  <div className="table-link-cell">
                    <strong>{organization.name}</strong>
                    <p className="table-link-cell__copy">{organization.region}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={organization.status} />
                </TableCell>
                <TableCell>{organization.plan}</TableCell>
                <TableCell>{organization.members}</TableCell>
                <TableCell>{organization.projects}</TableCell>
                <TableCell>{formatTimestamp(organization.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
