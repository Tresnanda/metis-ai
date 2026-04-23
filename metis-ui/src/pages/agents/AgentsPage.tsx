import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { FilterBar } from '../../components/shared/FilterBar'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Select } from '../../components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { cn } from '../../lib/cn'
import { formatTimestamp } from '../../lib/format'
import { getFiltersFromSearch, getSortFromSearch, setStateToSearch } from '../../lib/url-state'
import { usePageDensity } from '../../lib/ui-prefs'
import { AGENTS, filterAndSortAgents } from '../../lib/workbench-data'

const SORT_OPTIONS = [
  { value: 'updated-desc', label: 'Newest first' },
  { value: 'updated-asc', label: 'Oldest first' },
  { value: 'name-asc', label: 'Name A-Z' },
  { value: 'usage-desc', label: 'Most used' },
] as const

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'ready', label: 'Ready' },
  { value: 'draft', label: 'Draft' },
  { value: 'error', label: 'Error' },
  { value: 'archived', label: 'Archived' },
] as const

const TEAM_OPTIONS = ['all', ...new Set(AGENTS.map((agent) => agent.team))]

function getAgentsQuery(searchParams: URLSearchParams) {
  const filters = getFiltersFromSearch(searchParams, ['q', 'status', 'team'])
  const sort = getSortFromSearch(searchParams, { key: 'updatedAt', direction: 'desc' })

  return {
    search: typeof filters.q === 'string' ? filters.q : '',
    status: typeof filters.status === 'string' ? filters.status : 'all',
    team: typeof filters.team === 'string' ? filters.team : 'all',
    sort:
      sort?.key === 'name'
        ? `name-${sort.direction}`
        : sort?.key === 'usageCount'
          ? `usage-${sort.direction}`
          : `updated-${sort?.direction ?? 'desc'}`,
  }
}

export function AgentsPage() {
  const [density] = usePageDensity('agents')
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => getAgentsQuery(searchParams), [searchParams])
  const agents = useMemo(() => filterAndSortAgents(AGENTS, query), [query])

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
        sort: { key: sortKey === 'updated' ? 'updatedAt' : sortKey === 'usage' ? 'usageCount' : sortKey, direction },
      }),
      { replace: true },
    )
  }

  return (
    <IndexPageLayout
      title="Agents"
      description="Search, filter, and sort the agent catalog before opening a full editor."
      filters={
        <FilterBar
          pageKey="agents"
          title="Agent catalog"
          description="Sort and filter by lifecycle, team, and usage."
          searchValue={query.search}
          searchPlaceholder="Search agents"
          onSearchChange={(value) =>
            updateState({
              q: value || undefined,
              status: query.status === 'all' ? undefined : query.status,
              team: query.team === 'all' ? undefined : query.team,
            })
          }
          filters={
            <>
              <Select
                aria-label="Agent status"
                value={query.status}
                onChange={(event) =>
                  updateState({
                    q: query.search || undefined,
                    status: event.target.value === 'all' ? undefined : event.target.value,
                    team: query.team === 'all' ? undefined : query.team,
                  })
                }
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Agent team"
                value={query.team}
                onChange={(event) =>
                  updateState({
                    q: query.search || undefined,
                    status: query.status === 'all' ? undefined : query.status,
                    team: event.target.value === 'all' ? undefined : event.target.value,
                  })
                }
              >
                {TEAM_OPTIONS.map((team) => (
                  <option key={team} value={team}>
                    {team === 'all' ? 'All teams' : team}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Agent sort"
                value={query.sort}
                onChange={(event) =>
                  updateState(
                    {
                      q: query.search || undefined,
                      status: query.status === 'all' ? undefined : query.status,
                      team: query.team === 'all' ? undefined : query.team,
                    },
                    event.target.value,
                  )
                }
              >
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
            <p className="table-card__eyebrow">Global list</p>
            <h3 className="table-card__title">Agents and their current state</h3>
          </div>
          <StatusBadge status="ready" label={`${agents.length} matching`} />
        </div>

        <Table className={cn('table-density', `table-density--${density}`)}>
          <TableHeader>
            <TableRow>
              <TableHead>Agent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Usage</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {agents.map((agent) => (
              <TableRow key={agent.id}>
                <TableCell>
                  <div className="table-link-cell">
                    <Link className="table-link-cell__title" to={`/agents/${agent.id}`}>
                      {agent.name}
                    </Link>
                    <p className="table-link-cell__copy">{agent.description}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={agent.status} />
                </TableCell>
                <TableCell>{agent.team}</TableCell>
                <TableCell>{agent.usageCount.toLocaleString()}</TableCell>
                <TableCell>{formatTimestamp(agent.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
