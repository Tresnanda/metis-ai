import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { InspectorLayout } from '../../app/layout/templates/InspectorLayout'
import { MetricCard } from '../../components/shared/MetricCard'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import { formatTimestamp } from '../../lib/format'
import { findKnowledgeBase } from '../../lib/workbench-data'

export function KnowledgeBaseDetailPage() {
  const { kbId } = useParams()
  const kb = kbId ? findKnowledgeBase(kbId) : undefined
  const [searchQuery, setSearchQuery] = useState('')

  const filteredMatches = useMemo(() => {
    if (!kb) {
      return []
    }

    const search = searchQuery.trim().toLowerCase()

    return kb.searchMatches.filter(
      (match) =>
        !search ||
        [match.title, match.excerpt, kb.name, kb.description].some((value) =>
          String(value ?? '').toLowerCase().includes(search),
        ),
    )
  }, [kb, searchQuery])

  if (!kb) {
    return (
      <InspectorLayout title={`Knowledge Base ${kbId ?? ''}`.trim()} description="Knowledge base not found.">
        <p className="detail-copy">This knowledge base could not be found in the local demo dataset.</p>
      </InspectorLayout>
    )
  }

  return (
    <InspectorLayout
      title={kb.name}
      description={kb.description}
      inspectorTitle="KB inspector"
      inspector={
        <div className="detail-stack">
          <StatusBadge status={kb.status} />
          <div className="detail-meta">
            <span>Owner</span>
            <strong>{kb.owner}</strong>
          </div>
          <div className="detail-meta">
            <span>Sources</span>
            <strong>{kb.sourceCount}</strong>
          </div>
          <div className="detail-meta">
            <span>Documents</span>
            <strong>{kb.documentCount}</strong>
          </div>
          <div className="detail-meta">
            <span>Last synced</span>
            <strong>{formatTimestamp(kb.lastSyncedAt)}</strong>
          </div>
          <div className="detail-actions">
            <Button variant="outline">Trigger ingest</Button>
            <Button>Open search</Button>
          </div>
        </div>
      }
    >
      <section className="detail-panel kb-detail">
        <div className="detail-panel__header">
          <div>
            <p className="detail-panel__eyebrow">Ingest status</p>
            <h3 className="detail-panel__title">Corpus health and sync progress</h3>
          </div>
          <StatusBadge status={kb.status} />
        </div>

        <div className="kb-detail__metrics">
          <MetricCard label="Progress" value={`${kb.ingestProgress}%`} helper={kb.ingestLabel} />
          <MetricCard label="Sources" value={kb.sourceCount ?? 0} helper={kb.sourceLabel} />
          <MetricCard label="Documents" value={kb.documentCount} helper={`Updated ${formatTimestamp(kb.updatedAt)}`} />
        </div>

        <section className="detail-panel__subsection">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Sync events</p>
              <h3 className="detail-panel__title">Ingest timeline</h3>
            </div>
          </div>

          <div className="detail-timeline">
            {kb.events.map((event) => (
              <article key={event.label} className="detail-timeline__item">
                <div className="detail-timeline__marker" aria-hidden="true" />
                <div>
                  <div className="detail-timeline__row">
                    <h4 className="detail-timeline__title">{event.label}</h4>
                    <StatusBadge status={event.status} />
                  </div>
                  <p className="detail-copy">{event.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="detail-panel__subsection">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Quick semantic search</p>
              <h3 className="detail-panel__title">Find related content</h3>
            </div>
          </div>

          <label className="editor-field">
            <span>Search query</span>
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search this knowledge base"
            />
          </label>

          <div className="kb-search-panel__results">
            {filteredMatches.map((match) => (
              <article key={match.id} className="kb-search-result">
                <div className="kb-search-result__head">
                  <h4 className="kb-search-result__title">{match.title}</h4>
                  <StatusBadge status="ready" label={match.score} />
                </div>
                <p className="kb-search-result__copy">{match.excerpt}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="detail-panel__subsection">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Document index</p>
              <h3 className="detail-panel__title">Recent source content</h3>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kb.documents.map((document) => (
                <TableRow key={document.title}>
                  <TableCell>
                    <div className="table-link-cell">
                      <strong>{document.title}</strong>
                      <p className="table-link-cell__copy">{document.summary}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={document.status} />
                  </TableCell>
                  <TableCell>{formatTimestamp(document.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      </section>
    </InspectorLayout>
  )
}
