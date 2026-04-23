import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { FilterBar } from '../../components/shared/FilterBar'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Select } from '../../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { cn } from '../../lib/cn'
import { getFiltersFromSearch, getSortFromSearch, setStateToSearch } from '../../lib/url-state'
import { usePageDensity } from '../../lib/ui-prefs'
import { filterAndSortRuns, RUNS } from '../../lib/workbench-data'

const SORT_OPTIONS = [
  { value: 'updated-desc', label: 'Newest first' },
  { value: 'updated-asc', label: 'Oldest first' },
  { value: 'name-asc', label: 'Name A-Z' },
  { value: 'status-asc', label: 'Status A-Z' },
] as const

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'queued', label: 'Queued' },
  { value: 'running', label: 'Running' },
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

function getRunsQuery(searchParams: URLSearchParams) {
  const filters = getFiltersFromSearch(searchParams, ['q', 'status'])
  const sort = getSortFromSearch(searchParams, { key: 'updatedAt', direction: 'desc' })

  return {
    search: typeof filters.q === 'string' ? filters.q : '',
    status: typeof filters.status === 'string' ? filters.status : 'all',
    sort:
      sort?.key === 'name'
        ? `name-${sort.direction}`
        : sort?.key === 'status'
          ? `status-${sort.direction}`
          : `updated-${sort?.direction ?? 'desc'}`,
  }
}

export function RunsPage() {
  const [density] = usePageDensity('runs')
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => getRunsQuery(searchParams), [searchParams])
  const runs = useMemo(() => filterAndSortRuns(RUNS, query), [query])

  function updateState(nextFilters: Record<string, string | string[] | null | undefined>, nextSort = query.sort) {
    const [sortKey, direction] = nextSort.split('-') as [string, 'asc' | 'desc']
    const filters: Record<string, string | string[]> = {}

    for (const [key, value] of Object.entries(nextFilters)) {
      if (value === null || value === undefined || value === '') {
        continue
      }

      filters[key] = value
    }

    setSearchParams(
      setStateToSearch(searchParams, {
        filters,
        sort: { key: sortKey === 'updated' ? 'updatedAt' : sortKey, direction },
      }),
      { replace: true },
    )
  }

  return (
    <IndexPageLayout
      title="Runs"
      description="Search the global run ledger, filter by state, and open any run for an execution trace."
      filters={
        <FilterBar
          pageKey="runs"
          title="Run ledger"
          description="Use the filters and density toggle to tune the table for triage or auditing."
          searchValue={query.search}
          searchPlaceholder="Search runs"
          onSearchChange={(value) =>
            updateState({ q: value || undefined, status: query.status === 'all' ? undefined : query.status })
          }
          filters={
            <>
              <Select
                aria-label="Run status"
                value={query.status}
                onChange={(event) =>
                  updateState({
                    q: query.search || undefined,
                    status: event.target.value === 'all' ? undefined : event.target.value,
                  })
                }
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <Select aria-label="Run sort" value={query.sort} onChange={(event) => updateState({
                q: query.search || undefined,
                status: query.status === 'all' ? undefined : query.status,
              }, event.target.value)}>
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </>
          }
        />
      }
    >
      <section className="surface table-card">
        <div className="table-card__header">
          <div>
            <p className="table-card__eyebrow">Global table</p>
            <h3 className="table-card__title">Execution history</h3>
          </div>
          <StatusBadge status="ready" label={`${runs.length} matching`} />
        </div>

        <Table className={cn('table-density', `table-density--${density}`)}>
          <TableHeader>
            <TableRow>
              <TableHead>Run</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Started</TableHead>
              <TableHead>Duration</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.map((run) => (
              <TableRow key={run.id}>
                <TableCell>
                  <div className="table-link-cell">
                    <Link className="table-link-cell__title" to={`/runs/${run.id}`}>
                      {run.name}
                    </Link>
                    <p className="table-link-cell__copy">{run.summary}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={run.status} />
                </TableCell>
                <TableCell>{run.owner}</TableCell>
                <TableCell>{run.startedLabel}</TableCell>
                <TableCell>{run.duration}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
