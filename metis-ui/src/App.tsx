const tokenSwatches = [
  ['bg-primary', '--bg-primary'],
  ['bg-secondary', '--bg-secondary'],
  ['surface-elevated', '--surface-elevated'],
  ['surface-base', '--surface-base'],
  ['accent-primary', '--accent-primary'],
  ['accent-blue', '--accent-blue'],
  ['accent-amber', '--accent-amber'],
  ['accent-pink', '--accent-pink'],
  ['accent-green', '--accent-green'],
  ['state-info', '--state-info'],
  ['state-success', '--state-success'],
  ['state-warning', '--state-warning'],
  ['state-danger', '--state-danger'],
] as const

const tokenFill: Record<(typeof tokenSwatches)[number][0], string> = {
  'bg-primary': 'var(--bg-primary)',
  'bg-secondary': 'var(--bg-secondary)',
  'surface-elevated': 'var(--surface-elevated)',
  'surface-base': 'var(--surface-base)',
  'accent-primary': 'var(--accent-primary)',
  'accent-blue': 'var(--accent-blue)',
  'accent-amber': 'var(--accent-amber)',
  'accent-pink': 'var(--accent-pink)',
  'accent-green': 'var(--accent-green)',
  'state-info': 'var(--state-info)',
  'state-success': 'var(--state-success)',
  'state-warning': 'var(--state-warning)',
  'state-danger': 'var(--state-danger)',
}

function App() {
  return (
    <main className="app-shell">
      <section className="app-card">
        <p className="app-eyebrow">Metis UI</p>
        <h1 className="app-title">Locked visual foundation for the redesigned frontend.</h1>
        <p className="app-copy">
          This scaffold establishes the Vite React TypeScript app and the calm,
          low-contrast palette that later pages will inherit.
        </p>

        <div className="token-grid" aria-label="Design token palette">
          {tokenSwatches.map(([label, token]) => (
            <article className="token-swatch" key={token}>
              <div
                aria-hidden="true"
                className="token-swatch-color"
                style={{ background: tokenFill[label] }}
              />
              <p className="token-swatch-label">{token}</p>
              <p className="token-swatch-value">{label}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}

export default App
