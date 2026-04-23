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
import { CONVERSATIONS, filterAndSortConversations } from '../../lib/workbench-data'

const SORT_OPTIONS = [
  { value: 'updated-desc', label: 'Newest first' },
  { value: 'updated-asc', label: 'Oldest first' },
  { value: 'title-asc', label: 'Title A-Z' },
  { value: 'status-asc', label: 'Status A-Z' },
] as const

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'archived', label: 'Archived' },
] as const

function getConversationsQuery(searchParams: URLSearchParams) {
  const filters = getFiltersFromSearch(searchParams, ['q', 'status'])
  const sort = getSortFromSearch(searchParams, { key: 'updatedAt', direction: 'desc' })

  return {
    search: typeof filters.q === 'string' ? filters.q : '',
    status: typeof filters.status === 'string' ? filters.status : 'all',
    sort:
      sort?.key === 'title'
        ? `title-${sort.direction}`
        : sort?.key === 'status'
          ? `status-${sort.direction}`
          : `updated-${sort?.direction ?? 'desc'}`,
  }
}

export function ConversationsPage() {
  const [density] = usePageDensity('conversations')
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => getConversationsQuery(searchParams), [searchParams])
  const conversations = useMemo(() => filterAndSortConversations(CONVERSATIONS, query), [query])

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
      title="Conversations"
      description="Track the global conversation list, filter by lifecycle, and open a thread timeline."
      filters={
        <FilterBar
          pageKey="conversations"
          title="Conversation ledger"
          description="Search across support, sales, and knowledge conversations."
          searchValue={query.search}
          searchPlaceholder="Search conversations"
          onSearchChange={(value) =>
            updateState({ q: value || undefined, status: query.status === 'all' ? undefined : query.status })
          }
          filters={
            <>
              <Select
                aria-label="Conversation status"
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
              <Select
                aria-label="Conversation sort"
                value={query.sort}
                onChange={(event) =>
                  updateState(
                    {
                      q: query.search || undefined,
                      status: query.status === 'all' ? undefined : query.status,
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
            <h3 className="table-card__title">Conversation timeline index</h3>
          </div>
          <StatusBadge status="ready" label={`${conversations.length} matching`} />
        </div>

        <Table className={cn('table-density', `table-density--${density}`)}>
          <TableHeader>
            <TableRow>
              <TableHead>Conversation</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {conversations.map((conversation) => (
              <TableRow key={conversation.id}>
                <TableCell>
                  <div className="table-link-cell">
                    <Link className="table-link-cell__title" to={conversation.route}>
                      {conversation.title}
                    </Link>
                    <p className="table-link-cell__copy">{conversation.summary}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={conversation.status} />
                </TableCell>
                <TableCell>{conversation.channel}</TableCell>
                <TableCell>{formatTimestamp(conversation.updatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </IndexPageLayout>
  )
}
