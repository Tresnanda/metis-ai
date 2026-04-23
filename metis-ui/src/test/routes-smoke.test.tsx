import { describe, expect, it } from 'vitest'
import {
  getFiltersFromSearch,
  getPaginationFromSearch,
  getSortFromSearch,
  setFiltersToSearch,
  setPaginationToSearch,
  setSortToSearch,
  setStateToSearch,
} from '../lib/url-state'
import { getUiPrefs, setUiPrefs } from '../lib/ui-prefs'

describe('url state helpers', () => {
  it('round-trips filters, sort, and pagination through search params', () => {
    const searchParams = new URLSearchParams(
      'status=ready&status=draft&q=agent&page=2&pageSize=50&sort=updatedAt&order=desc',
    )

    expect(getFiltersFromSearch(searchParams)).toEqual({
      status: ['ready', 'draft'],
      q: 'agent',
    })
    expect(getSortFromSearch(searchParams)).toEqual({ key: 'updatedAt', direction: 'desc' })
    expect(getPaginationFromSearch(searchParams)).toEqual({ page: 2, pageSize: 50 })

    const next = setStateToSearch(searchParams, {
      filters: { status: 'running', owner: ['alice', 'bob'] },
      sort: { key: 'createdAt', direction: 'asc' },
      pagination: { page: 3, pageSize: 25 },
    })

    expect(getFiltersFromSearch(next)).toEqual({
      status: 'running',
      owner: ['alice', 'bob'],
    })
    expect(getSortFromSearch(next)).toEqual({ key: 'createdAt', direction: 'asc' })
    expect(getPaginationFromSearch(next)).toEqual({ page: 3, pageSize: 25 })
  })

  it('can update individual search segments', () => {
    let searchParams = new URLSearchParams('q=agent')
    searchParams = setFiltersToSearch(searchParams, { q: 'updated', status: ['ready'] })
    searchParams = setSortToSearch(searchParams, { key: 'name', direction: 'asc' })
    searchParams = setPaginationToSearch(searchParams, { page: 4, pageSize: 10 })

    expect(searchParams.toString()).toContain('q=updated')
    expect(searchParams.toString()).toContain('status=ready')
    expect(searchParams.toString()).toContain('sort=name')
    expect(searchParams.toString()).toContain('order=asc')
    expect(searchParams.toString()).toContain('page=4')
    expect(searchParams.toString()).toContain('pageSize=10')
  })
})

describe('ui prefs helpers', () => {
  it('persists density by page key', () => {
    const pageKey = `test-${crypto.randomUUID()}`
    expect(getUiPrefs(pageKey).density).toBe('comfortable')

    setUiPrefs(pageKey, { density: 'compact' })

    expect(getUiPrefs(pageKey).density).toBe('compact')
  })
})
