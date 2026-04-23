import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IndexPageLayout } from '../../app/layout/templates/IndexPageLayout'
import { FilterBar } from '../../components/shared/FilterBar'
import { MetricCard } from '../../components/shared/MetricCard'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { cn } from '../../lib/cn'
import { formatTimestamp } from '../../lib/format'
import { getFiltersFromSearch, setStateToSearch } from '../../lib/url-state'
import { usePageDensity } from '../../lib/ui-prefs'
import { KNOWLEDGE_BASES } from '../../lib/workbench-data'

export function KnowledgeBasesPage() {
  const [density] = usePageDensity('knowledge-bases')
  const [searchParams, setSearchParams] = useSearchParams()
  const [semanticQuery, setSemanticQuery] = useState('')
  const filters = useMemo(() => getFiltersFromSearch(searchParams, ['q']), [searchParams])
  const query = typeof filters.q === 'string' ? filters.q : ''

  const bases = useMemo(() => {
    const search = query.trim().toLowerCase()

    return KNOWLEDGE_BASES.filter((kb) =>
      !search ||
      [kb.name, kb.description, kb.owner, kb.sourceLabel, kb.status].some((value) =>
        String(value ?? '').toLowerCase().includes(search),
      ),
    )
  }, [query])

  const semanticResults = useMemo(() => {
    const semanticSearch = semanticQuery.trim().toLowerCase()

    return KNOWLEDGE_BASES.flatMap((kb) =>
      kb.searchMatches
        .filter(
          (match) =>
            !semanticSearch ||
            [match.title, match.excerpt, kb.name, kb.description].some((value) =>
              String(value ?? '').toLowerCase().includes(semanticSearch),
            ),
        )
        .map((match) => ({ ...match, kbName: kb.name, kbRoute: kb.route })),
    ).slice(0, 4)
  }, [semanticQuery])

  function updateState(nextQuery: string) {
    setSearchParams(
      setStateToSearch(searchParams, {
        filters: nextQuery ? { q: nextQuery } : {},
      }),
      { replace: true },
    )
  }

  return (
    <IndexPageLayout
      title="Knowledge Bases"
      description="Track ingest health, browse sources, and launch a fast semantic search against the indexed corpus."
      actions={
        <>
          <Button variant="outline">Reindex all</Button>
          <Button>New KB</Button>
        </>
      }
      metrics={[
        <MetricCard key="ready" label="Ready" value={KNOWLEDGE_BASES.filter((kb) => kb.status === 'ready').length} />,
        <MetricCard key="syncing" label="Syncing" value={KNOWLEDGE_BASES.filter((kb) => kb.status === 'syncing').length} />,
        <MetricCard
          key="documents"
          label="Documents"
          value={KNOWLEDGE_BASES.reduce((total, kb) => total + kb.documentCount, 0)}
          helper="Combined indexed document count."
        />,
      ]}
      filters={
        <FilterBar
          pageKey="knowledge-bases"
          title="Knowledge base catalog"
          description="Search by name, owner, source, or ingest status."
          searchValue={query}
          searchPlaceholder="Search knowledge bases"
          onSearchChange={updateState}
          filters={<></>}
        />
      }
    >
      <div className="kb-workspace">
        <section className="surface table-card kb-workspace__table">
          <div className="table-card__header">
            <div>
              <p className="table-card__eyebrow">Index</p>
              <h3 className="table-card__title">Indexed knowledge bases</h3>
            </div>
            <StatusBadge status="ready" label={`${bases.length} matching`} />
          </div>

          <Table className={cn('table-density', `table-density--${density}`)}>
            <TableHeader>
              <TableRow>
                <TableHead>Knowledge base</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sources</TableHead>
                <TableHead>Documents</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bases.map((kb) => (
                <TableRow key={kb.id}>
                  <TableCell>
                    <div className="table-link-cell">
                      <Link className="table-link-cell__title" to={kb.route}>
                        {kb.name}
                      </Link>
                      <p className="table-link-cell__copy">{kb.description}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={kb.status} />
                  </TableCell>
                  <TableCell>{kb.sourceCount}</TableCell>
                  <TableCell>{kb.documentCount}</TableCell>
                  <TableCell>{formatTimestamp(kb.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <aside className="kb-workspace__panel surface">
          <div className="kb-search-panel__head">
            <div>
              <p className="kb-search-panel__eyebrow">Quick semantic search</p>
              <h3 className="kb-search-panel__title">Ask the indexed corpus</h3>
            </div>
            <StatusBadge status="ready" label="Live search" />
          </div>

          <label className="editor-field">
            <span>Search query</span>
            <Input
              value={semanticQuery}
              onChange={(event) => setSemanticQuery(event.target.value)}
              placeholder="Ask a question or search a phrase"
            />
          </label>

          <div className="kb-search-panel__results">
            {semanticResults.map((match) => (
              <article key={match.id} className="kb-search-result">
                <div className="kb-search-result__head">
                  <h4 className="kb-search-result__title">{match.title}</h4>
                  <StatusBadge status="ready" label={match.score} />
                </div>
                <p className="kb-search-result__copy">{match.excerpt}</p>
                <p className="kb-search-result__meta">
                  <span>{match.kbName}</span>
                  <Link to={match.kbRoute}>Open</Link>
                </p>
              </article>
            ))}
            {!semanticResults.length ? <p className="detail-copy">No semantic matches yet. Try a broader query.</p> : null}
          </div>
        </aside>
      </div>
    </IndexPageLayout>
  )
}
