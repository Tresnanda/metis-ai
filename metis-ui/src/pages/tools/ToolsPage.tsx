import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { FilterBar } from '../../components/shared/FilterBar'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Select } from '../../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { cn } from '../../lib/cn'
import { formatTimestamp } from '../../lib/format'
import { getFiltersFromSearch, setStateToSearch } from '../../lib/url-state'
import { usePageDensity } from '../../lib/ui-prefs'
import { TOOLS } from '../../lib/workbench-data'

export function ToolsPage() {
  const [density] = usePageDensity('tools')
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => getFiltersFromSearch(searchParams, ['q', 'status']), [searchParams])

  const query = {
    search: typeof filters.q === 'string' ? filters.q : '',
    status: typeof filters.status === 'string' ? filters.status : 'all',
  }

  const tools = useMemo(() => {
    const search = query.search.trim().toLowerCase()

    return TOOLS.filter((tool) => {
      const matchesSearch =
        !search ||
        [tool.name, tool.kind, tool.status, tool.owner, tool.description, tool.notes].some((value) =>
          String(value ?? '').toLowerCase().includes(search),
        )
      const matchesStatus = query.status === 'all' || tool.status === query.status

      return matchesSearch && matchesStatus
    })
  }, [query.search, query.status])

  function updateState(nextFilters: Record<string, string | string[] | null | undefined>) {
    const filtersToSet: Record<string, string | string[]> = {}

    for (const [key, value] of Object.entries(nextFilters)) {
      if (value === null || value === undefined || value === '') {
        continue
      }

      filtersToSet[key] = value
    }

    setSearchParams(setStateToSearch(searchParams, { filters: filtersToSet }), { replace: true })
  }

  return (
    <IndexPageLayout
      title="Tools"
      description="Browse the tool catalog, inspect lifecycle state, and open the canvas editor for any tool."
      actions={<Link className="ui-button ui-button--default" to="/tools/tool-inbox">Create tool</Link>}
      filters={
        <FilterBar
          pageKey="tools"
          title="Tool catalog"
          description="Search by name, kind, owner, or notes."
          searchValue={query.search}
          searchPlaceholder="Search tools"
          onSearchChange={(value) => updateState({ q: value || undefined, status: query.status === 'all' ? undefined : query.status })}
          filters={
            <Select
              aria-label="Tool status"
              value={query.status}
              onChange={(event) =>
                updateState({
                  q: query.search || undefined,
                  status: event.target.value === 'all' ? undefined : event.target.value,
                })
              }
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="error">Error</option>
            </Select>
          }
        />
      }
    >
      <section className="surface table-card">
        <div className="table-card__header">
          <div>
            <p className="table-card__eyebrow">Tool inventory</p>
            <h3 className="table-card__title">Canvas-backed workflows</h3>
          </div>
          <StatusBadge status="ready" label={`${tools.length} matching`} />
        </div>

        <Table className={cn('table-density', `table-density--${density}`)}>
          <TableHeader>
            <TableRow>
              <TableHead>Tool</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tools.map((tool) => (
              <TableRow key={tool.id}>
                <TableCell>
                  <div className="table-link-cell">
                    <Link className="table-link-cell__title" to={tool.route}>
                      {tool.name}
                    </Link>
                    <p className="table-link-cell__copy">{tool.description}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={tool.status} />
                </TableCell>
                <TableCell>{tool.kind}</TableCell>
                <TableCell>{tool.owner}</TableCell>
                <TableCell>{formatTimestamp(tool.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
