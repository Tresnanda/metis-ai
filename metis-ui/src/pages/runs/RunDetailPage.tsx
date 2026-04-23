import { useParams } from 'react-router-dom'
import { InspectorLayout } from '../../app/layout/templates/InspectorLayout'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { findRun } from '../../lib/workbench-data'

export function RunDetailPage() {
  const { runId } = useParams()
  const run = runId ? findRun(runId) : undefined

  if (!run) {
    return (
      <InspectorLayout title={`Run ${runId ?? ''}`.trim()} description="Run not found.">
        <p className="detail-copy">This run could not be found in the local demo dataset.</p>
      </InspectorLayout>
    )
  }

  return (
    <InspectorLayout
      title={run.name}
      description={run.summary}
      inspectorTitle="Run inspector"
      inspector={
        <div className="detail-stack">
          <StatusBadge status={run.status} />
          <div className="detail-meta">
            <span>Source</span>
            <strong>{run.source}</strong>
          </div>
          <div className="detail-meta">
            <span>Owner</span>
            <strong>{run.owner}</strong>
          </div>
          <div className="detail-meta">
            <span>Started</span>
            <strong>{run.startedLabel}</strong>
          </div>
          <div className="detail-meta">
            <span>Duration</span>
            <strong>{run.duration}</strong>
          </div>
          <div className="detail-actions">
            <Button variant="outline">Cancel run</Button>
            <Button>Retry run</Button>
          </div>
        </div>
      }
    >
      <section className="detail-panel">
        <div className="detail-panel__header">
          <div>
            <p className="detail-panel__eyebrow">Execution trace</p>
            <h3 className="detail-panel__title">Run steps and logs</h3>
          </div>
          <StatusBadge status={run.status} />
        </div>

        <div className="detail-timeline">
          {run.steps.map((step) => (
            <article key={step.name} className="detail-timeline__item">
              <div className="detail-timeline__marker" aria-hidden="true" />
              <div>
                <div className="detail-timeline__row">
                  <h4 className="detail-timeline__title">{step.name}</h4>
                  <StatusBadge status={step.status} />
                </div>
                <p className="detail-copy">{step.detail}</p>
                <p className="detail-meta">
                  <span>Step time</span>
                  <strong>{step.time}</strong>
                </p>
              </div>
            </article>
          ))}
        </div>

        <section className="detail-panel__subsection">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Logs</p>
              <h3 className="detail-panel__title">Recent output</h3>
            </div>
          </div>
          <pre className="detail-log">{run.logs?.join('\n') ?? 'No logs available.'}</pre>
          <pre className="detail-log detail-log--secondary">{JSON.stringify(run.output, null, 2)}</pre>
        </section>
      </section>
    </InspectorLayout>
  )
}
