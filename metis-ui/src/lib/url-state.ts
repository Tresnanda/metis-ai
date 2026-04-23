import type { PaginationState, SortDirection, SortState } from './types'

const RESERVED_KEYS = new Set(['page', 'pageSize', 'sort', 'order'])

export interface SearchState {
  filters: Record<string, string | string[]>
  sort?: SortState
  pagination: PaginationState
}

function parseInteger(value: string | null | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? '', 10)

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function normalizeValue(values: string[]) {
  if (values.length <= 1) {
    return values[0] ?? ''
  }

  return values
}

export function getFiltersFromSearch(searchParams: URLSearchParams, keys?: string[]) {
  const targetKeys = keys ?? [...searchParams.keys()].filter((key) => !RESERVED_KEYS.has(key))
  const filters: Record<string, string | string[]> = {}

  for (const key of targetKeys) {
    const values = searchParams.getAll(key)

    if (values.length === 0) {
      continue
    }

    filters[key] = normalizeValue(values)
  }

  return filters
}

export function setFiltersToSearch(
  searchParams: URLSearchParams,
  filters: Record<string, string | string[] | null | undefined>,
) {
  const next = new URLSearchParams(searchParams)

  for (const key of [...next.keys()]) {
    if (!RESERVED_KEYS.has(key)) {
      next.delete(key)
    }
  }

  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === '') {
      next.delete(key)
      continue
    }

    next.delete(key)

    if (Array.isArray(value)) {
      for (const item of value) {
        next.append(key, item)
      }
    } else {
      next.set(key, value)
    }
  }

  return next
}

export function getSortFromSearch(
  searchParams: URLSearchParams,
  fallback: SortState = { key: '', direction: 'asc' },
): SortState | undefined {
  const key = searchParams.get('sort') ?? fallback.key
  const direction = (searchParams.get('order') as SortDirection | null) ?? fallback.direction

  if (!key) {
    return undefined
  }

  return {
    key,
    direction: direction === 'desc' ? 'desc' : 'asc',
  } satisfies SortState
}

export function setSortToSearch(searchParams: URLSearchParams, sort?: SortState | null) {
  const next = new URLSearchParams(searchParams)

  if (!sort?.key) {
    next.delete('sort')
    next.delete('order')
    return next
  }

  next.set('sort', sort.key)
  next.set('order', sort.direction)

  return next
}

export function getPaginationFromSearch(
  searchParams: URLSearchParams,
  fallback: PaginationState = { page: 1, pageSize: 20 },
) {
  return {
    page: parseInteger(searchParams.get('page'), fallback.page),
    pageSize: parseInteger(searchParams.get('pageSize'), fallback.pageSize),
  }
}

export function setPaginationToSearch(searchParams: URLSearchParams, pagination: PaginationState) {
  const next = new URLSearchParams(searchParams)
  next.set('page', String(Math.max(1, pagination.page)))
  next.set('pageSize', String(Math.max(1, pagination.pageSize)))
  return next
}

export function getStateFromSearch(
  searchParams: URLSearchParams,
  fallback?: Partial<SearchState>,
): SearchState {
  return {
    filters: getFiltersFromSearch(searchParams),
    sort: getSortFromSearch(searchParams, fallback?.sort ?? { key: '', direction: 'asc' }),
    pagination: getPaginationFromSearch(searchParams, fallback?.pagination),
  }
}

export function setStateToSearch(searchParams: URLSearchParams, state: Partial<SearchState>) {
  let next = new URLSearchParams(searchParams)

  if (state.filters) {
    next = setFiltersToSearch(next, state.filters)
  }

  next = setSortToSearch(next, state.sort)

  if (state.pagination) {
    next = setPaginationToSearch(next, state.pagination)
  }

  return next
}
